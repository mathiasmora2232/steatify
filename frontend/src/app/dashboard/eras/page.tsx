import { redirect } from 'next/navigation';

export default function ErasRedirectPage() {
  redirect('/dashboard/identity?tab=eras');
}
