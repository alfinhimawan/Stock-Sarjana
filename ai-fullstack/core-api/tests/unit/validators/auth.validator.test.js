const authValidator = require('../../../src/validators/auth.validator');

describe('Unit — auth.validator.login', () => {
  test('menerima username dan password valid serta memangkas spasi username', () => {
    const { value, error } = authValidator.login.body.validate(
      { username: '  koordinator  ', password: 'PasswordKuat123' },
      { abortEarly: false, stripUnknown: true }
    );

    expect(error).toBeUndefined();
    expect(value).toEqual({
      username: 'koordinator',
      password: 'PasswordKuat123',
    });
  });

  test('menolak body kosong dengan detail error untuk username dan password', () => {
    const { error } = authValidator.login.body.validate({}, { abortEarly: false });

    expect(error).toBeDefined();
    const fields = error.details.map((d) => d.path.join('.'));
    expect(fields).toEqual(expect.arrayContaining(['username', 'password']));
  });

  test('menolak tipe data salah dan string kosong', () => {
    const { error } = authValidator.login.body.validate(
      { username: '', password: 12345 },
      { abortEarly: false }
    );

    expect(error).toBeDefined();
    expect(error.details.length).toBeGreaterThanOrEqual(2);
  });
});
