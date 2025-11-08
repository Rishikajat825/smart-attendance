-- Drop the restrictive SELECT policy
DROP POLICY "Users can view their own profile" ON public.profiles;

-- Create a new policy allowing everyone to view profiles
CREATE POLICY "Everyone can view profiles"
  ON public.profiles FOR SELECT
  USING (true);
