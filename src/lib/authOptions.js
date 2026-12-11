import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { collection, dbConnect } from '@/lib/dbConnect';

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const cleanEmail = credentials.email.toLowerCase().trim();
        const userCollection = dbConnect(collection.USER);
        const user = await userCollection.findOne({ email: cleanEmail });

        if (!user || !user.password) {
          return null;
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          shopName: user.shopName || 'Oyon Pharmacy',
          role: user.role || 'pharmacist',
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.shopName = user.shopName;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.shopName = token.shopName;
        session.user.role = token.role;

        if (session.user.email) {
          try {
            const dbUser = await dbConnect(collection.USER).findOne(
              { email: session.user.email.toLowerCase().trim() },
              { projection: { role: 1, shopName: 1, name: 1, image: 1 } }
            );
            if (dbUser) {
              session.user.role = dbUser.role || 'user';
              session.user.shopName = dbUser.shopName || session.user.shopName;
              session.user.name = dbUser.name || session.user.name;
              session.user.image = dbUser.image || '';
            }
          } catch {
            // Keep token role if DB lookup fails
          }
        }
      }
      return session;
    },
  },
  secret:
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'oyon-pharmacy-dev-secret' : undefined),
};
