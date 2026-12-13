import { redirect } from 'next/navigation';

export async function GET(_request: Request) {
  redirect('/design');
}
