-- Create enum for user roles
CREATE TYPE user_role AS ENUM ('student', 'faculty', 'admin');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role user_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Create user_roles table for role management
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role user_role NOT NULL,
  UNIQUE(user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- User roles policies
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role user_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create attendance_sessions table (faculty creates these)
CREATE TABLE public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  session_name TEXT NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  radius_meters INTEGER DEFAULT 100 NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  start_time TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  end_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;

-- Attendance sessions policies
CREATE POLICY "Everyone can view active sessions"
  ON public.attendance_sessions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Faculty can create sessions"
  ON public.attendance_sessions FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'faculty'));

CREATE POLICY "Faculty can update their own sessions"
  ON public.attendance_sessions FOR UPDATE
  USING (auth.uid() = faculty_id);

-- Create attendance_records table
CREATE TABLE public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.attendance_sessions(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  photo_url TEXT,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  marked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(session_id, student_id)
);

-- Enable RLS
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

-- Attendance records policies
CREATE POLICY "Students can view their own attendance"
  ON public.attendance_records FOR SELECT
  USING (auth.uid() = student_id);

CREATE POLICY "Students can mark their attendance"
  ON public.attendance_records FOR INSERT
  WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Faculty can view all attendance records"
  ON public.attendance_records FOR SELECT
  USING (public.has_role(auth.uid(), 'faculty'));

CREATE POLICY "Admins can view all attendance records"
  ON public.attendance_records FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- Create storage bucket for attendance photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('attendance-photos', 'attendance-photos', false);

-- Storage policies
CREATE POLICY "Students can upload their attendance photos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'attendance-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own photos"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'attendance-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Faculty can view all photos"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'attendance-photos' AND
    public.has_role(auth.uid(), 'faculty')
  );

CREATE POLICY "Admins can view all photos"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'attendance-photos' AND
    public.has_role(auth.uid(), 'admin')
  );

-- Function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    (NEW.raw_user_meta_data->>'role')::user_role
  );
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (
    NEW.id,
    (NEW.raw_user_meta_data->>'role')::user_role
  );
  
  RETURN NEW;
END;
$$;

-- Trigger for new user registration
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable realtime for attendance sessions
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_sessions;

-- -- attandace percentage
-- ✅ Make sure the `is_present` column exists
ALTER TABLE public.attendance_records 
ADD COLUMN IF NOT EXISTS is_present BOOLEAN DEFAULT true;

-- ✅ (Optional) Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_attendance_records_session_id 
ON public.attendance_records (session_id);

