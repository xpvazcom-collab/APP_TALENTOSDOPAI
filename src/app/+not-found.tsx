import { Redirect } from 'expo-router';

/** Endereço desconhecido (ex.: link antigo): volta para o início. */
export default function NotFound() {
  return <Redirect href="/" />;
}
