'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiRequestError } from '@/lib/marketplace-api';
import { useMarketplaceAuth } from '@/lib/marketplace-auth-context';

type AuthMode = 'login' | 'register';

export function MarketplaceAuthPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useMarketplaceAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [errorMessage, setErrorMessage] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const returnUrl = useMemo(
    () => String(searchParams.get('returnUrl') || '/marketplace'),
    [searchParams],
  );

  useEffect(() => {
    if (searchParams.get('mode') === 'register') {
      setMode('register');
    }
  }, [searchParams]);

  const submit = async () => {
    setErrorMessage('');

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setErrorMessage('Completa email y contrasena.');
        return;
      }

      try {
        await auth.login(email.trim(), password);
        router.push(returnUrl);
      } catch (error) {
        if (error instanceof ApiRequestError) {
          setErrorMessage(error.message || 'No se pudo iniciar sesion.');
        } else {
          setErrorMessage('No se pudo iniciar sesion.');
        }
      }
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('Completa nombre y apellido.');
      return;
    }
    if (!phone.trim()) {
      setErrorMessage('El telefono es obligatorio.');
      return;
    }
    if (!email.trim() || !password) {
      setErrorMessage('Completa email y contrasena.');
      return;
    }

    try {
      await auth.register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        address: address.trim() || undefined,
        email: email.trim(),
        password,
      });
      router.push(returnUrl);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMessage(error.message || 'No se pudo crear la cuenta.');
      } else {
        setErrorMessage('No se pudo crear la cuenta.');
      }
    }
  };

  if (!auth.hydrated) {
    return <div className="catalog-state">Cargando sesion...</div>;
  }

  if (auth.isAuthenticated) {
    return (
      <section className="mk-auth-page">
        <article className="auth-card">
          <Link className="back-link" href="/marketplace">Volver al marketplace</Link>
          <h1>Ya iniciaste sesion</h1>
          <p>Puedes continuar con tu compra o revisar tu panel de cuenta.</p>
          <div className="auth-inline-actions">
            <Link className="btn-outline" href="/marketplace/account">Ir a mi cuenta</Link>
            <Link className="btn-primary" href={returnUrl}>Continuar</Link>
          </div>
        </article>
      </section>
    );
  }

  return (
    <section className="mk-auth-page">
      <article className="auth-card">
        <Link className="back-link" href="/marketplace">Volver al marketplace</Link>
        <h1>Cuenta marketplace</h1>
        <p>Inicia sesion o registrate para guardar tu historial de pedidos.</p>

        <div className="mode-switch">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
            Iniciar sesion
          </button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
            Registrarme
          </button>
        </div>

        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === 'register' ? (
            <>
              <label>
                Nombres
                <input type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
              </label>
              <label>
                Apellidos
                <input type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} />
              </label>
              <label>
                Telefono
                <input type="text" value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
              <label>
                Direccion (opcional)
                <input type="text" value={address} onChange={(event) => setAddress(event.target.value)} />
              </label>
            </>
          ) : null}

          <label>
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Contrasena
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>

          {errorMessage ? <p className="error-msg">{errorMessage}</p> : null}

          <button type="submit" className="submit-btn" disabled={auth.loading}>
            {auth.loading ? 'Procesando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
          </button>
        </form>
      </article>
    </section>
  );
}
