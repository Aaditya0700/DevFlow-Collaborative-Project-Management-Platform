import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
// Dummy hash used to reduce timing differences when the account does not exist.
const DUMMY_PASSWORD_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8lvZ9m9mJ5f7vX9rQy7s6Yq7sQxQeW';

function invalidCredentialsError() {
  const err = new Error(INVALID_CREDENTIALS_MESSAGE);
  err.statusCode = 401;
  return err;
}

export async function loginUser({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  const passwordHash = user?.passwordHash || DUMMY_PASSWORD_HASH;
  const passwordMatches = await bcrypt.compare(String(password), passwordHash);

  if (!user || !passwordMatches) {
    throw invalidCredentialsError();
  }

  const token = jwt.sign({}, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    }
  };
}
