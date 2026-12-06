import { validateLogin } from './login-validation';

describe('validateLogin', () => {
  it('accepts both fields', () => {
    expect(validateLogin({ email: 'a@b.c', password: 'x' })).toEqual({});
  });

  it('asks for the email', () => {
    expect(validateLogin({ email: '   ', password: 'x' })).toEqual({
      email: 'Ingresa tu correo.',
    });
  });

  it('asks for the password', () => {
    expect(validateLogin({ email: 'a@b.c', password: '' })).toEqual({
      password: 'Ingresa tu contraseña.',
    });
  });

  it('reports both when both are empty', () => {
    expect(Object.keys(validateLogin({ email: '', password: '' }))).toEqual([
      'email',
      'password',
    ]);
  });
});
