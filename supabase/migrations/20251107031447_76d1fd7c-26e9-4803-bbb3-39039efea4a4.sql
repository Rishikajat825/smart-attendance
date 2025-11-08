-- Fix issue #1: Allow faculty to view all their own sessions (not just active ones)
DROP POLICY "Everyone can view active sessions" ON public.attendance_sessions;

CREATE POLICY "Everyone can view active sessions"
  ON public.attendance_sessions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Faculty can view their own sessions"
  ON public.attendance_sessions FOR SELECT
  USING (auth.uid() = faculty_id);

-- Fix issue #2: Make attendance-photos bucket public so getPublicUrl() works
UPDATE storage.buckets 
SET public = true 
WHERE id = 'attendance-photos';