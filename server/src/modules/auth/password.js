import bcrypt from 'bcryptjs';

const COST = 12;
// Compared against when an email doesn't exist, so a login takes the same time either way
// (prevents discovering which emails have accounts by timing the response).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', COST);

export const PASSWORD_MIN = 12;
export const hashPassword = (password) => bcrypt.hash(password, COST);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash ?? DUMMY_HASH);
