import { redirect } from 'next/navigation';

export default function VersusRedirectPage() {
  redirect('/dashboard/identity?tab=versus');
}
