import { createClient } from '@supabase/supabase-js';


// Initialize database client
const supabaseUrl = 'https://jayvqkoeyjcmscnruvdy.databasepad.com';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjA4MTRjY2ZiLWYzZDctNGNmNC1hZGNlLTI1MGFlNTk2YjY5NyJ9.eyJwcm9qZWN0SWQiOiJqYXl2cWtvZXlqY21zY25ydXZkeSIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzc0MzQxODk0LCJleHAiOjIwODk3MDE4OTQsImlzcyI6ImZhbW91cy5kYXRhYmFzZXBhZCIsImF1ZCI6ImZhbW91cy5jbGllbnRzIn0.mis11doSuVeSZEgTyVmsA9wEHRpN0p4pEHEIgTviKTs';
const supabase = createClient(supabaseUrl, supabaseKey);


export { supabase };