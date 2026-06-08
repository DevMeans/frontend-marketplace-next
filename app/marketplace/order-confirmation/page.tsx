import { redirect } from 'next/navigation';

export default function OrderConfirmationIndexPage() {
  redirect('/marketplace/track-order');
}
