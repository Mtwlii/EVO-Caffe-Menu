import { TABLE_COUNT } from '@/features/tables';

export default function Home() {
  return (
    <main style={{ padding: 24 }}>
      <h1>EVO Cafe</h1>
      <p>نسخة تجريبية منفصلة (Next.js). عدد الطاولات الثابت: {TABLE_COUNT}</p>
    </main>
  );
}
