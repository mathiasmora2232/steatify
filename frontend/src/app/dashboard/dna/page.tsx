import { redirect } from 'next/navigation';

export default function DnaRedirectPage() {
  redirect('/dashboard/identity?tab=adn');
}
