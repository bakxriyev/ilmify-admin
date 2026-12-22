import { redirect } from 'next/navigation';

/** Chats moved to /telegram-bot; old links keep working. */
export default function InboxRedirect() {
  redirect('/telegram-bot');
}
