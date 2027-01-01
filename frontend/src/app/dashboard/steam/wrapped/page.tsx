import { redirect } from 'next/navigation';

export default function SteamWrappedRedirectPage() {
  redirect('/dashboard/wrapped?tab=steam');
}
