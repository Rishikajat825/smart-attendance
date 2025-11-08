import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { LogOut, Plus, StopCircle, Users, MapPin, Eye } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Session {
  id: string;
  session_name: string;
  is_active: boolean;
  start_time: string;
  end_time: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

interface AttendanceRecord {
  id: string;
  marked_at: string;
  photo_url: string;
  latitude: number;
  longitude: number;
  profiles: {
    full_name: string;
  };
}

const FacultyDashboard = () => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionName, setSessionName] = useState('');
  const [creating, setCreating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewingAttendance, setViewingAttendance] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      fetchSessions();
    }
  }, [user]);

  const fetchSessions = async () => {
    if (!user) return;
    
    const { data, error } = await supabase
      .from('attendance_sessions')
      .select('*')
      .eq('faculty_id', user.id)
      .order('start_time', { ascending: false });

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch sessions',
        variant: 'destructive',
      });
    } else {
      setSessions(data || []);
    }
  };

  const createSession = async () => {
    if (!sessionName.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a session name',
        variant: 'destructive',
      });
      return;
    }

    setCreating(true);

    // Get current location
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { error } = await supabase.from('attendance_sessions').insert({
          session_name: sessionName,
          faculty_id: user?.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          radius_meters: 50,
          is_active: true,
        });

        if (error) {
          toast({
            title: 'Error',
            description: error.message,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Success',
            description: 'Attendance session created',
          });
          setSessionName('');
          setDialogOpen(false);
          fetchSessions();
        }
        setCreating(false);
      },
      () => {
        toast({
          title: 'Location Error',
          description: 'Please enable location services',
          variant: 'destructive',
        });
        setCreating(false);
      }
    );
  };

  const endSession = async (sessionId: string) => {
    const { error } = await supabase
      .from('attendance_sessions')
      .update({ is_active: false, end_time: new Date().toISOString() })
      .eq('id', sessionId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to end session',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Success',
        description: 'Session ended',
      });
      fetchSessions();
    }
  };

  const viewAttendance = async (session: Session) => {
    const { data, error } = await supabase
      .from('attendance_records')
      .select(`
        *,
        profiles!attendance_records_student_id_fkey(full_name)
      `)
      .eq('session_id', session.id)
      .order('marked_at', { ascending: false });

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch attendance',
        variant: 'destructive',
      });
    } else {
      setAttendanceRecords(data || []);
      setSelectedSession(session);
      setViewingAttendance(true);
    }
  };

  

  // const viewAttendance = async (session: Session) => {
  // const { data, error } = await supabase
  //   .from('attendance_records')
  //   .select(`
  //     student_id,
  //     is_present,
  //     profiles!attendance_records_student_id_fkey(full_name)
  //   `)
  //   .order('marked_at', { ascending: false });

  // if (error) {
  //   toast({
  //     title: 'Error',
  //     description: 'Failed to fetch attendance',
  //     variant: 'destructive',
  //   });
  //   return;
  // }
  // }

  // 
  

  // 
  // ......
  // ✅ Group by student_id
//   const studentMap: Record<string, { name: string; total: number; present: number }> = {};

//   data.forEach((rec) => {
//     if (!studentMap[rec.student_id]) {
//       studentMap[rec.student_id] = {
//         name: rec.profiles.full_name,
//         total: 0,
//         present: 0,
//       };
//     }
//     studentMap[rec.student_id].total++;
//     if (rec.is_present) studentMap[rec.student_id].present++;
//   });

//   // ✅ Calculate individual percentages
//   const percentages = Object.entries(studentMap).map(([id, s]) => ({
//     id,
//     name: s.name,
//     percentage: ((s.present / s.total) * 100).toFixed(2),
//   }));

//   console.log("Student Attendance %", percentages);

//   setAttendanceRecords(percentages);
//   setSelectedSession(session);
//   setViewingAttendance(true);
// };



  // 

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
          <h1 className="text-3xl font-bold">Faculty Dashboard</h1>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="mb-6">
              <Plus className="w-4 h-4 mr-2" />
              Create Attendance Session
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Session</DialogTitle>
              <DialogDescription>
                Start a new attendance session. Your current location will be used.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="sessionName">Session Name</Label>
                <Input
                  id="sessionName"
                  placeholder="e.g., Computer Science - Lecture 5"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>Location will be automatically captured (100m radius)</span>
              </div>
              <Button onClick={createSession} disabled={creating} className="w-full">
                {creating ? 'Creating...' : 'Create Session'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <h2 className="text-xl font-semibold mb-4">Your Sessions</h2>
        
        {sessions.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">No sessions created yet</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {sessions.map((session) => (
              <Card key={session.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{session.session_name}</CardTitle>
                      <CardDescription>
                        Started: {new Date(session.start_time).toLocaleString()}
                      </CardDescription>
                    </div>
                    {session.is_active ? (
                      <Badge className="bg-accent">Active</Badge>
                    ) : (
                      <Badge variant="outline">Ended</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => viewAttendance(session)}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View Attendance Details
                    </Button>
                    {session.is_active && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => endSession(session.id)}
                      >
                        <StopCircle className="w-4 h-4 mr-2" />
                        End Session
                      </Button>
                      
                      
                    )}
                    <Button
                        variant="outline"
                        size="sm"
                        // onClick={() => endSession(session.id)}
                      >
                        <StopCircle className="w-4 h-4 mr-2" />
                        100%
                      </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={viewingAttendance} onOpenChange={setViewingAttendance}>
          <DialogContent className="max-w-4xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>{selectedSession?.session_name} - Attendance Details</DialogTitle>
              <DialogDescription>
                {attendanceRecords.length} student{attendanceRecords.length !== 1 ? 's' : ''} marked attendance
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="h-[500px] pr-4">
              {attendanceRecords.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  No attendance records yet
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Photo</TableHead>
                      <TableHead>Marked At</TableHead>
                      <TableHead>Location</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceRecords.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">{record.profiles.full_name}</TableCell>
                        <TableCell>
                          <a 
                            href={record.photo_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-block"
                          >
                            <img 
                              src={record.photo_url} 
                              alt="Student attendance photo" 
                              className="w-16 h-16 object-cover rounded-md border hover:scale-105 transition-transform cursor-pointer"
                            />
                          </a>
                        </TableCell>
                        <TableCell>{new Date(record.marked_at).toLocaleString()}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {record.latitude.toFixed(6)}, {record.longitude.toFixed(6)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default FacultyDashboard;
