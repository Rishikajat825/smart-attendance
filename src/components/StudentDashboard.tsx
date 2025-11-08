import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { LogOut, Camera, MapPin, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface AttendanceSession {
  id: string;
  session_name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  start_time: string;
  faculty_id: string;
  profiles: {
    full_name: string;
  };
}

const StudentDashboard = () => {
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    fetchSessions();
    getUserLocation();

    const channel = supabase
      .channel('attendance-sessions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance_sessions',
        },
        () => {
          fetchSessions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          toast({
            title: 'Location Error',
            description: 'Please enable location services to mark attendance',
            variant: 'destructive',
          });
        }
      );
    }
  };

  const fetchSessions = async () => {
    const { data, error } = await supabase
      .from('attendance_sessions')
      .select(`
        *,
        profiles!attendance_sessions_faculty_id_fkey(full_name)
      `)
      .eq('is_active', true)
      .order('start_time', { ascending: false });

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch attendance sessions',
        variant: 'destructive',
      });
    } else {
      setSessions(data || []);
    }
    setLoading(false);
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  };

  const isWithinRange = (session: AttendanceSession) => {
    if (!userLocation) return false;
    const distance = calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      session.latitude,
      session.longitude
    );
    return distance <= session.radius_meters;
  };

  const capturePhoto = async (): Promise<Blob | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      
      if (videoRef.current && canvasRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // Wait a moment for camera to stabilize
        await new Promise(resolve => setTimeout(resolve, 1000));

        const context = canvasRef.current.getContext('2d');
        if (context) {
          canvasRef.current.width = videoRef.current.videoWidth;
          canvasRef.current.height = videoRef.current.videoHeight;
          context.drawImage(videoRef.current, 0, 0);

          return new Promise((resolve) => {
            canvasRef.current?.toBlob((blob) => {
              stream.getTracks().forEach(track => track.stop());
              resolve(blob);
            }, 'image/jpeg');
          });
        }
      }
      return null;
    } catch (error) {
      toast({
        title: 'Camera Error',
        description: 'Failed to access camera',
        variant: 'destructive',
      });
      return null;
    }
  };

  const markAttendance = async (session: AttendanceSession) => {
    if (!userLocation) {
      toast({
        title: 'Location Required',
        description: 'Please enable location services',
        variant: 'destructive',
      });
      return;
    }

    if (!isWithinRange(session)) {
      toast({
        title: 'Out of Range',
        description: 'You must be within 100 meters of the class to mark attendance',
        variant: 'destructive',
      });
      return;
    }

    setMarkingAttendance(true);

    // Capture photo
    const photoBlob = await capturePhoto();
    if (!photoBlob) {
      setMarkingAttendance(false);
      return;
    }

    // Upload photo to storage
    const fileName = `${user?.id}/${session.id}/${Date.now()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('attendance-photos')
      .upload(fileName, photoBlob);

    if (uploadError) {
      toast({
        title: 'Upload Failed',
        description: 'Failed to upload photo',
        variant: 'destructive',
      });
      setMarkingAttendance(false);
      return;
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('attendance-photos')
      .getPublicUrl(fileName);

    // Mark attendance
    const { error } = await supabase.from('attendance_records').insert({
      session_id: session.id,
      student_id: user?.id,
      photo_url: publicUrl,
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
    });

    if (error) {
      if (error.code === '23505') {
        toast({
          title: 'Already Marked',
          description: 'You have already marked attendance for this session',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      }
    } else {
      toast({
        title: 'Success',
        description: 'Attendance marked successfully!',
      });
      fetchSessions();
    }

    setMarkingAttendance(false);
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to logout',
        variant: 'destructive',
      });
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <div className="container mx-auto p-4 md:p-6 max-w-4xl">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Student Dashboard</h1>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Location Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {userLocation ? (
              <Badge variant="outline" className="bg-accent text-accent-foreground">
                <CheckCircle className="w-4 h-4 mr-2" />
                Location Enabled
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-warning/10 text-warning border-warning">
                <AlertCircle className="w-4 h-4 mr-2" />
                Location Disabled
              </Badge>
            )}
          </CardContent>
        </Card>

        <h2 className="text-xl font-semibold mb-4">Active Sessions</h2>
        
        {loading ? (
          <p className="text-muted-foreground">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Clock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No active attendance sessions</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {sessions.map((session) => (
              <Card key={session.id}>
                <CardHeader>
                  <CardTitle>{session.session_name}</CardTitle>
                  <CardDescription>Faculty: {session.profiles.full_name}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    Started: {new Date(session.start_time).toLocaleString()}
                  </div>
                  
                  {isWithinRange(session) ? (
                    <Button
                      onClick={() => markAttendance(session)}
                      disabled={markingAttendance}
                      className="w-full"
                    >
                      <Camera className="w-4 h-4 mr-2" />
                      {markingAttendance ? 'Marking Attendance...' : 'Mark Attendance'}
                    </Button>
                  ) : (
                    <div className="bg-warning/10 border border-warning rounded-md p-4">
                      <div className="flex items-center gap-2 text-warning">
                        <AlertCircle className="w-5 h-5" />
                        <p className="font-medium">Out of Range</p>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        You must be within {session.radius_meters}m of the class location
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Hidden video and canvas for photo capture */}
        <video ref={videoRef} style={{ display: 'none' }} />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
    </div>
  );
};

export default StudentDashboard;
