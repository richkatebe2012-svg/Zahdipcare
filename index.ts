export type UserRole = 'super_admin' | 'cfo' | 'program_manager' | 'hear_care_assistant' | 'audiology_technician' | 'client';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  avatar_url?: string;
  title?: string;
  is_active: boolean;
  created_at: string;
}

export interface StaffWhitelist {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  title?: string;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  date: string;
  time_in: string | null;
  time_out: string | null;
  hours_worked: number | null;
  status: 'on_time' | 'late' | 'absent' | 'day_off';
  day_off_reason?: string;
  created_at: string;
  users?: User;
}

export interface DailyReport {
  id: string;
  user_id: string;
  date: string;
  tasks_completed: string;
  challenges?: string;
  notes?: string;
  status: 'submitted' | 'approved' | 'commented';
  ceo_comment?: string;
  created_at: string;
  users?: User;
}

export interface WeeklyTask {
  id: string;
  title: string;
  description?: string;
  assigned_to: string;
  assigned_by: string;
  start_date: string;
  end_date: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed';
  created_at: string;
  assignee?: User;
  assigner?: User;
}

export interface Client {
  id: string;
  full_name: string;
  date_of_birth?: string;
  gender?: string;
  phone?: string;
  email?: string;
  address?: string;
  hearing_history?: string;
  ear_condition?: string;
  milestone: 'registration' | 'screening' | 'treatment' | 'testing' | 'fitting' | 'follow_up' | 'sign_language' | 'closed';
  is_vulnerable: boolean;
  vulnerability_reasons: string[];
  fee_exempt: boolean;
  left_ear_image?: string;
  right_ear_image?: string;
  registered_by?: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  staff_id: string;
  date: string;
  time: string;
  type?: string;
  notes?: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  created_at: string;
  clients?: Client;
  users?: User;
}

export interface CashbookEntry {
  id: string;
  date: string;
  description: string;
  type: 'income' | 'expense';
  category?: string;
  amount: number;
  recorded_by?: string;
  created_at: string;
}

export interface Payroll {
  id: string;
  user_id: string;
  month: string;
  basic_salary: number;
  deductions: number;
  net_salary: number;
  status: 'draft' | 'cfo_signed' | 'ceo_approved' | 'paid';
  cfo_signature?: string;
  ceo_signature?: string;
  created_at: string;
  users?: User;
}

export interface BoardMeeting {
  id: string;
  date: string;
  title: string;
  agenda?: string;
  minutes?: string;
  attendees: string[];
  signatures: any[];
  status: 'scheduled' | 'in_progress' | 'completed';
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at: string;
}

export interface EarImage {
  id: string;
  client_id: string;
  ear_side: 'left' | 'right';
  image_url: string;
  file_name?: string;
  file_size?: number;
  uploaded_by?: string;
  review_status: 'pending' | 'reviewed' | 'flagged' | 'approved';
  reviewed_by?: string;
  review_notes?: string;
  reviewed_at?: string;
  created_at: string;
  clients?: Client;
  uploader?: User;
  reviewer?: User;
}

export interface Prescription {
  id: string;
  client_id: string;
  prescribed_by: string;
  diagnosis?: string;
  infection_assessment?: string;
  medication?: string;
  instructions?: string;
  follow_up_date?: string;
  digital_signature?: string;
  signed_at?: string;
  status: 'draft' | 'signed' | 'dispensed';
  created_at: string;
  clients?: Client;
  prescriber?: User;
}

export interface Audiogram {
  id: string;
  client_id: string;
  test_type: 'self_test' | 'manual_upload' | 'professional' | 'staff_assisted';
  left_ear_data: AudiogramPoint[];
  right_ear_data: AudiogramPoint[];
  notes?: string;
  review_notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: string;
  rejected_at?: string;
  conducted_by?: string;
  conducted_by_name?: string;
  device_info?: string;
  created_at: string;
  clients?: Client;
}

export interface AudiogramPoint {

  frequency: number;
  decibel: number;
}

export interface HearingAidInfo {
  model: string;
  manufacturer: string;
  type: string; // BTE, ITE, CIC, RIC, etc.
  serial_number?: string;
  color?: string;
  battery_type?: string;
  warranty_months?: number;
}

export interface GainSetting {
  frequency: number;
  gain: number;
  target: number;
}

export interface Fitting {
  id: string;
  client_id: string;
  audiogram_id: string;
  fitted_by?: string;
  fitted_by_name?: string;
  right_ear_aid: HearingAidInfo;
  left_ear_aid: HearingAidInfo;
  right_ear_gains: GainSetting[];
  left_ear_gains: GainSetting[];
  right_ear_mold: string;
  left_ear_mold: string;
  fitting_notes?: string;
  client_feedback?: string;
  follow_up_date?: string;
  follow_up_notes?: string;
  status: 'draft' | 'completed' | 'follow_up_scheduled' | 'closed';
  completed_at?: string;
  created_at: string;
  updated_at: string;
  clients?: Client;
  audiograms?: Audiogram;
}

export interface DigitalSignature {
  id: string;
  user_id: string;
  signature_data: string;
  signature_type: 'drawn' | 'typed' | 'uploaded';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentSignature {
  id: string;
  document_type: 'prescription' | 'payroll' | 'board_minutes' | 'report' | 'cashbook' | 'other';
  document_id: string;
  signer_id: string;
  signer_name: string;
  signer_role?: string;
  signer_title?: string;
  signature_data: string;
  signature_hash?: string;
  signed_at: string;
  ip_address?: string;
  notes?: string;
  created_at: string;
}

export type DocumentType = DocumentSignature['document_type'];

export type ActiveView = 
  | 'dashboard' | 'clients' | 'staff' | 'appointments' | 'financials' 
  | 'reports' | 'board' | 'settings' | 'sign-language' | 'notifications' 
  | 'ear-images' | 'client-dashboard' | 'self-test' | 'prescriptions'
  | 'my-appointments' | 'my-records' | 'audiogram-review' | 'audiometer'
  | 'fittings';




export const MILESTONE_STAGES = [
  'registration', 'screening', 'treatment', 'testing', 'fitting', 'follow_up', 'sign_language', 'closed'
] as const;

export const MILESTONE_LABELS: Record<string, string> = {
  registration: 'Registration',
  screening: 'Screening',
  treatment: 'Treatment',
  testing: 'Testing',
  fitting: 'Fitting',
  follow_up: 'Follow-up',
  sign_language: 'Sign Language',
  closed: 'Closed',
};

export const STAFF_WHITELIST_CONTACTS = [
  { name: 'Richard Katebe', phone: '+260950092429', email: 'richkatebe2012@gmail.com' },
  { name: 'Ruth Lungu', phone: '+260976619305', email: 'ruthlungu2718@gmail.com' },
  { name: 'Kingstone Katebe', phone: '+447954429923', email: 'kkatebe@hotmail.com' },
  { name: 'Alphar Nowanga', phone: '+260963533759', email: 'nowanga945@gmail.com' },
  { name: 'Sinoya Mbewe', phone: '+260978871462', email: 'mbewe1sinoya@gmail.com' },
];
