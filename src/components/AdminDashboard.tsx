import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { LogOut, Users, Calendar, CheckCircle, Percent } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Stats {
  totalStudents: number;
  totalFaculty: number;
  activeSessions: number;
  totalAttendance: number;
}

interface StudentAttendance {
  student_id: string;
  full_name: string;
  total_sessions: number;
  attended_sessions: number;
  percentage: number;
}

const AdminDashboard = () => {
  const [stats, setStats] = useState<Stats>({
    totalStudents: 0,
    totalFaculty: 0,
    activeSessions: 0,
    totalAttendance: 0,
  });
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<StudentAttendance[]>([]);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchStats();
    fetchRecentSessions();
    fetchStudentAttendance();
  }, []);

  const fetchStats = async () => {
    const [students, faculty, sessions, attendance] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'faculty'),
      supabase.from('attendance_sessions').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('attendance_records').select('*', { count: 'exact', head: true }),
    ]);

    setStats({
      totalStudents: students.count || 0,
      totalFaculty: faculty.count || 0,
      activeSessions: sessions.count || 0,
      totalAttendance: attendance.count || 0,
    });
  };

  const fetchRecentSessions = async () => {
    const { data, error } = await supabase
      .from('attendance_sessions')
      .select(`
        *,
        profiles!attendance_sessions_faculty_id_fkey(full_name)
      `)
      .order('start_time', { ascending: false })
      .limit(10);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch sessions',
        variant: 'destructive',
      });
    } else {
      setRecentSessions(data || []);
    }
  };

  const fetchStudentAttendance = async () => {
    // Get all students
    const { data: students, error: studentsError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('role', 'student');

    if (studentsError) {
      toast({
        title: 'Error',
        description: 'Failed to fetch student data',
        variant: 'destructive',
      });
      return;
    }

    // Get total number of sessions
    const { count: totalSessions, error: sessionsError } = await supabase
      .from('attendance_sessions')
      .select('*', { count: 'exact', head: true });

    if (sessionsError) {
      toast({
        title: 'Error',
        description: 'Failed to fetch sessions count',
        variant: 'destructive',
      });
      return;
    }

    // Get attendance records for each student
    const attendanceData: StudentAttendance[] = await Promise.all(
      (students || []).map(async (student) => {
        const { count: attendedCount } = await supabase
          .from('attendance_records')
          .select('*', { count: 'exact', head: true })
          .eq('student_id', student.id);

        const attended = attendedCount || 0;
        const total = totalSessions || 0;
        const percentage = total > 0 ? (attended / total) * 100 : 0;

        return {
          student_id: student.id,
          full_name: student.full_name,
          total_sessions: total,
          attended_sessions: attended,
          percentage: Math.round(percentage),
        };
      })
    );

    // Sort by percentage descending
    attendanceData.sort((a, b) => b.percentage - a.percentage);
    setStudentAttendance(attendanceData);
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
      <div className="container mx-auto p-4 md:p-6 max-w-6xl">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudents}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Faculty</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalFaculty}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeSessions}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Attendance</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalAttendance}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="sessions" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="sessions">Recent Sessions</TabsTrigger>
            <TabsTrigger value="attendance">Student Attendance</TabsTrigger>
          </TabsList>

          <TabsContent value="sessions">
            <Card>
              <CardHeader>
                <CardTitle>Recent Sessions</CardTitle>
                <CardDescription>Latest attendance sessions across all faculty</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Session Name</TableHead>
                      <TableHead>Faculty</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Started</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentSessions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No sessions found
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentSessions.map((session) => (
                        <TableRow key={session.id}>
                          <TableCell className="font-medium">{session.session_name}</TableCell>
                          <TableCell>{session.profiles.full_name}</TableCell>
                          <TableCell>
                            <span className={session.is_active ? 'text-accent font-medium' : 'text-muted-foreground'}>
                              {session.is_active ? 'Active' : 'Ended'}
                            </span>
                          </TableCell>
                          <TableCell>{new Date(session.start_time).toLocaleString()}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attendance">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Percent className="w-5 h-5" />
                  Student Attendance Percentage
                </CardTitle>
                <CardDescription>Overall attendance statistics for all students</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Attended</TableHead>
                      <TableHead>Total Sessions</TableHead>
                      <TableHead>Percentage</TableHead>
                      <TableHead>Progress</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {studentAttendance.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          No student data available
                        </TableCell>
                      </TableRow>
                    ) : (
                      studentAttendance.map((student) => (
                        <TableRow key={student.student_id}>
                          <TableCell className="font-medium">{student.full_name}</TableCell>
                          <TableCell>{student.attended_sessions}</TableCell>
                          <TableCell>{student.total_sessions}</TableCell>
                          <TableCell>
                            <span className={`font-semibold ${
                              student.percentage >= 75 ? 'text-accent' : 
                              student.percentage >= 50 ? 'text-warning' : 
                              'text-destructive'
                            }`}>
                              {student.percentage}%
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={student.percentage} className="h-2 w-24" />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
