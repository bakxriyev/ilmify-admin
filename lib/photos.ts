import { fileUrl } from '@/services/superApi';

/** The database keeps only the file name of an uploaded photo; this makes the address to show it. */
const photo = (folder: 'students' | 'teachers', v?: string | null) => {
  if (!v) return null;
  if (/^(https?:|blob:|data:)/.test(v)) return v;
  return fileUrl(v.includes('/') ? v : `uploads/${folder}/${v}`);
};

export const studentPhoto = (v?: string | null) => photo('students', v);
export const teacherPhoto = (v?: string | null) => photo('teachers', v);
