import type { NextAuthOptions, Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { diagnostic } from "@/lib/diagnostics";
import { rateLimit } from "@/lib/rate-limit";

export const authOptions: NextAuthOptions = {
  logger: { error() { diagnostic("AUTH_REQUEST_FAILED"); }, warn() { diagnostic("AUTH_REQUEST_FAILED"); }, debug() {} },
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/admin/login" },
  providers: [CredentialsProvider({
    name: "Administrator",
    credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
    async authorize(credentials, request) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;
      const ip = request.headers?.["x-forwarded-for"] || "local";
      if (!rateLimit(`login:${ip}:${email}`, 5, 15 * 60_000) || !email || !password || !await connectDB()) return null;
      const user = await User.findOne({ email }).select("+passwordHash");
      if (!user || !["admin", "editor"].includes(user.role) || !await bcrypt.compare(password, user.passwordHash)) return null;
      return { id: user._id.toString(), name: user.name, email: user.email, role: user.role, authVersion: Number(user.authVersion || 0) };
    },
  })],
  callbacks: {
    async jwt({ token, user }) {
      if (user) { token.role = user.role; token.authVersion = Number(user.authVersion || 0); }
      token.invalid = true;
      if (!token.sub || !/^[a-f\d]{24}$/i.test(token.sub) || !await connectDB()) return token;
      try { const current = await User.findById(token.sub).select("role authVersion").lean(); if (current && ["admin", "editor"].includes(current.role) && Number(current.authVersion || 0) === Number(token.authVersion || 0)) { token.invalid = false; token.role = current.role; } } catch { /* Fail closed; never log account data or tokens. */ }
      return token;
    },
    async session({ session, token }) { if (token.invalid || !token.sub || !["admin", "editor"].includes(String(token.role))) return null as unknown as Session; if (session.user) { session.user.id = token.sub; session.user.role = String(token.role); } return session; },
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
};
