import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, getUserAgent, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { getDb } from "@/lib/db";
import { registerSchema } from "@/lib/validation/auth";
import { hashPassword } from "@/lib/auth/password";
import { replaceSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { toPublicUser } from "@/lib/auth/dal";
import { COOKIE_NAMES } from "@/lib/auth/config";
import { Prisma } from "@/lib/generated/prisma/client";

const emailTaken = () =>
  new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");

/** POST /api/auth/register: creates the account and signs it in. */
export const POST = apiRoute(async (req) => {
  const ip = getClientIp(req);
  await rateLimit(`register:ip:${ip}`, 5, 60 * 60);

  const { email, password } = await parseJson(req, registerSchema);
  const db = getDb();

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    throw emailTaken();
  }

  let user;
  try {
    user = await db.user.create({
      data: { email, passwordHash: await hashPassword(password) },
    });
  } catch (err) {
    // Two concurrent sign-ups with the same email: the unique constraint catches the loser.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw emailTaken();
    }
    throw err;
  }

  const tokens = await replaceSession(req.cookies.get(COOKIE_NAMES.refresh)?.value, user, {
    ip,
    userAgent: getUserAgent(req),
  });
  const res = ok({ user: toPublicUser(user) }, { status: 201 });
  setAuthCookies(res, tokens);
  return res;
});
