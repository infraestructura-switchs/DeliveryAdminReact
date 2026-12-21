import { Navigate, useSearchParams } from 'react-router';

export default function LegacyFormRoute({ list }: { list: string }) {
  const [params] = useSearchParams();
  const edit = params.get('edit');
  const query = edit ? '?editar=' + encodeURIComponent(edit) : '?nuevo=1';
  return <Navigate replace to={'/pantallas/' + list + query} />;
}
