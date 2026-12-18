import { NextResponse } from 'next/server';
import { verifyBearerRequest } from '@/src/lib/auth-server.ts';
import {
  getCloudSqlAccountData,
  getOrdersForFirebaseUid,
  upsertFirebaseUserInCloudSql,
} from '@/src/db/store.ts';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized: Invalid token' }, { status: 401 });
  }

  try {
    const email = decoded.email ?? '';
    const fullName =
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : undefined;

    const user = await upsertFirebaseUserInCloudSql({
      uid: decoded.uid,
      email,
      fullName,
    });
    const [userOrders, accountRow] = await Promise.all([
      getOrdersForFirebaseUid(decoded.uid),
      getCloudSqlAccountData(decoded.uid),
    ]);

    return NextResponse.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        zodiacSign: user.zodiacSign,
      },
      orders: userOrders,
      accountData: accountRow
        ? {
            favorites: JSON.parse(accountRow.favoritesJson || '[]'),
            cart: JSON.parse(accountRow.cartJson || '[]'),
            updatedAt: accountRow.updatedAt,
          }
        : { favorites: [], cart: [], updatedAt: null },
    });
  } catch (error: unknown) {
    console.error('Failed to synchronize user profile:', error);
    const message =
      error instanceof Error ? error.message : 'Database query failed. Please try again later.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
