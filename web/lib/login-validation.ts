export interface LoginFields {
  email: string;
  password: string;
}

export type LoginErrors = Partial<Record<keyof LoginFields, string>>;

/** Checks the form before calling the API, so an empty field never reaches it. */
export function validateLogin({ email, password }: LoginFields): LoginErrors {
  const errors: LoginErrors = {};
  if (!email.trim()) errors.email = 'Ingresa tu correo.';
  if (!password) errors.password = 'Ingresa tu contraseña.';
  return errors;
}
