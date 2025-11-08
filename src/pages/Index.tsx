import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { GraduationCap, MapPin, Camera, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10">
      <div className="container mx-auto px-4 py-12 md:py-20">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-primary rounded-full mb-6">
            <GraduationCap className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">RealTime Attendance Tracking System</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Smart, location-based attendance tracking with image capture for educational institutions
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-12 max-w-5xl mx-auto">
          <Card>
            <CardHeader>
              <MapPin className="w-8 h-8 text-primary mb-2" />
              <CardTitle>Location-Based</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Students can only mark attendance within 100 meters of the class location
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Camera className="w-8 h-8 text-primary mb-2" />
              <CardTitle>Image Capture</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Automatic photo capture when marking attendance for enhanced security
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Users className="w-8 h-8 text-primary mb-2" />
              <CardTitle>Role-Based Access</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Separate dashboards for students, faculty, and administrators
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        <div className="text-center space-y-4">
          <div>
            <Button size="lg" onClick={() => navigate('/login')} className="mr-4">
              Login
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate('/register/student')}>
              Get Started
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Register as a <button onClick={() => navigate('/register/student')} className="text-primary hover:underline">Student</button> or <button onClick={() => navigate('/register/faculty')} className="text-primary hover:underline">Faculty</button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Index;
