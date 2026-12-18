import { asc, desc, eq, notInArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  newsletterSubscribers,
  orders,
  productReviews,
  products,
  promoCodes,
  restockAlerts,
  siteSettings,
  userAccountData,
  users,
} from './schema.ts';
import type { DatabaseState, StoredUser } from '../../lib/server-store';
import type {
  GenderFilter,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductReview,
  UserAddress,
} from '../../lib/types';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getCloudSqlSetting<T>(key: string): Promise<T | null> {
  try {
    const rows = await db
      .select({ valueJson: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, key))
      .limit(1);
    if (!rows[0]) return null;
    return safeJson<T | null>(rows[0].valueJson, null);
  } catch (error) {
    console.error('Database setting read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function setCloudSqlSetting(key: string, value: unknown): Promise<void> {
  try {
    const serialized = JSON.stringify(value);
    await db
      .insert(siteSettings)
      .values({ key, valueJson: serialized })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { valueJson: serialized },
      });
  } catch (error) {
    console.error('Database setting write failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function readCloudSqlStore(
  createInitialState: () => DatabaseState
): Promise<DatabaseState> {
  try {
    const existingProducts = await db
      .select({ id: products.id })
      .from(products)
      .limit(1);

    const initializedFlag = await getCloudSqlSetting<boolean>('store_initialized');
    if (existingProducts.length === 0 && !initializedFlag) {
      const initial = createInitialState();
      await writeCloudSqlStore(initial);
      await setCloudSqlSetting('store_initialized', true);
      return initial;
    }

    const [
      productRows,
      orderRows,
      alertRows,
      promoRows,
      newsletterRows,
      settingRows,
      userRows,
      reviewRows,
    ] = await Promise.all([
      db.select().from(products).orderBy(asc(products.sortOrder)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(restockAlerts).orderBy(desc(restockAlerts.createdAt)),
      db.select().from(promoCodes),
      db.select().from(newsletterSubscribers).orderBy(desc(newsletterSubscribers.createdAt)),
      db.select().from(siteSettings),
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(productReviews).orderBy(desc(productReviews.createdAt)),
    ]);

    const reviewsByProduct = new Map<string, ProductReview[]>();
    for (const r of reviewRows) {
      const list = reviewsByProduct.get(r.productId) || [];
      list.push({
        id: r.id,
        author: r.author,
        rating: r.rating,
        comment: r.comment,
        date: r.createdAt,
        photoUrl: r.photoUrl || undefined,
        orderTrackingCode: r.orderTrackingCode || undefined,
        verified: r.verified,
      });
      reviewsByProduct.set(r.productId, list);
    }

    const mappedProducts: Product[] = productRows.map((p) => {
      const embeddedReviews = safeJson<ProductReview[]>(p.reviewsJson, []);
      const tableReviews = reviewsByProduct.get(p.id) || [];
      const mergedMap = new Map<string, ProductReview>();
      for (const rev of [...tableReviews, ...embeddedReviews]) {
        if (rev?.id && !mergedMap.has(rev.id)) mergedMap.set(rev.id, rev);
      }
      return {
        id: p.id,
        slug: p.slug,
        nameFr: p.nameFr,
        nameEn: p.nameEn,
        category: p.category as ProductCategory,
        gender: p.gender as GenderFilter,
        signSlug: p.signSlug || undefined,
        signNumber: p.signNumber || undefined,
        priceFcfa: p.priceFcfa,
        descriptionFr: p.descriptionFr,
        descriptionEn: p.descriptionEn,
        fabricCareFr: p.fabricCareFr,
        fabricCareEn: p.fabricCareEn,
        colors: safeJson(p.colorsJson, []),
        images: safeJson(p.imagesJson, []),
        modelUrl: p.modelUrl || undefined,
        visualType: p.visualType as Product['visualType'],
        available: p.available,
        sizeStock: safeJson(p.sizeStockJson, {}),
        featured: p.featured,
        isNew: p.isNew,
        isTestItem: p.isTestItem,
        accentColor: (p.accentColor === '#E10600' ||
        p.accentColor === '#1F4FD8' ||
        p.accentColor === '#0A0A0A'
          ? p.accentColor
          : '#0A0A0A') as Product['accentColor'],
        reviews: Array.from(mergedMap.values()),
      };
    });

    const mappedOrders: Order[] = orderRows.map((o) => ({
      id: o.id,
      trackingCode: o.trackingCode,
      userId: o.userId || undefined,
      customerEmail: o.customerEmail,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      shippingAddress: safeJson(o.shippingAddressJson, {
        fullName: o.customerName,
        email: o.customerEmail,
        phone: o.customerPhone,
        commune: '',
        street: '',
        city: 'Abidjan',
        country: "Côte d'Ivoire",
      }),
      items: safeJson(o.itemsJson, []),
      subtotalFcfa: o.subtotalFcfa,
      discountFcfa: o.discountFcfa,
      shippingFcfa: o.shippingFcfa,
      totalFcfa: o.totalFcfa,
      promoCode: o.promoCode || undefined,
      paymentMethod: o.paymentMethod as PaymentMethod,
      paymentProvider: o.paymentProvider as Order['paymentProvider'],
      paymentStatus: o.paymentStatus as Order['paymentStatus'],
      status: o.status as OrderStatus,
      createdAt: o.createdAt,
    }));

    const settingsMap = new Map<string, string>();
    for (const s of settingRows) settingsMap.set(s.key, s.valueJson);

    const announcement = safeJson(settingsMap.get('announcement'), {
      textFr: 'Livraison partout en Côte d’Ivoire',
      textEn: 'Delivery across Côte d’Ivoire & Worldwide',
      active: true,
    });
    const adminPasscodeHash = safeJson<string | undefined>(
      settingsMap.get('admin_passcode_hash'),
      undefined
    );

    const mappedUsers: StoredUser[] = userRows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone || '',
      zodiacSign: u.zodiacSign || undefined,
      role: u.role === 'admin' ? 'admin' : 'customer',
      notifyDrops: u.notifyDrops,
      notifyOrders: u.notifyOrders,
      addresses: safeJson<UserAddress[]>(u.addressesJson, []),
      passwordHash: u.passwordHash,
      createdAt: u.createdAt,
    }));

    return {
      products: mappedProducts,
      orders: mappedOrders,
      restockAlerts: alertRows.map((a) => ({
        id: a.id,
        productId: a.productId,
        productName: a.productName,
        size: a.size,
        email: a.email,
        createdAt: a.createdAt,
        notified: a.notified,
      })),
      promoCodes: promoRows.map((p) => ({
        code: p.code,
        discountPercent: p.discountPercent,
        active: p.active,
        usesCount: p.usesCount,
      })),
      newsletterEmails: newsletterRows.map((n) => n.email),
      announcement,
      users: mappedUsers,
      adminPasscodeHash,
    };
  } catch (error) {
    console.error('Cloud SQL store read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function writeCloudSqlStore(state: DatabaseState): Promise<void> {
  try {
    const productIds = state.products.map((p) => p.id);
    if (productIds.length > 0) {
      await db.delete(products).where(notInArray(products.id, productIds));
    } else {
      await db.delete(products);
    }

    for (let i = 0; i < state.products.length; i++) {
      const p = state.products[i];
      await db
        .insert(products)
        .values({
          id: p.id,
          slug: p.slug,
          nameFr: p.nameFr,
          nameEn: p.nameEn,
          category: p.category,
          gender: p.gender,
          signSlug: p.signSlug ?? null,
          signNumber: p.signNumber ?? null,
          priceFcfa: p.priceFcfa,
          descriptionFr: p.descriptionFr,
          descriptionEn: p.descriptionEn,
          fabricCareFr: p.fabricCareFr,
          fabricCareEn: p.fabricCareEn,
          colorsJson: JSON.stringify(p.colors || []),
          imagesJson: JSON.stringify(p.images || []),
          modelUrl: p.modelUrl ?? null,
          visualType: p.visualType,
          available: Boolean(p.available),
          sizeStockJson: JSON.stringify(p.sizeStock || {}),
          featured: Boolean(p.featured),
          isNew: Boolean(p.isNew),
          isTestItem: Boolean(p.isTestItem),
          accentColor: p.accentColor ?? '#0A0A0A',
          reviewsJson: JSON.stringify(p.reviews || []),
          sortOrder: i,
        })
        .onConflictDoUpdate({
          target: products.id,
          set: {
            slug: p.slug,
            nameFr: p.nameFr,
            nameEn: p.nameEn,
            category: p.category,
            gender: p.gender,
            signSlug: p.signSlug ?? null,
            signNumber: p.signNumber ?? null,
            priceFcfa: p.priceFcfa,
            descriptionFr: p.descriptionFr,
            descriptionEn: p.descriptionEn,
            fabricCareFr: p.fabricCareFr,
            fabricCareEn: p.fabricCareEn,
            colorsJson: JSON.stringify(p.colors || []),
            imagesJson: JSON.stringify(p.images || []),
            modelUrl: p.modelUrl ?? null,
            visualType: p.visualType,
            available: Boolean(p.available),
            sizeStockJson: JSON.stringify(p.sizeStock || {}),
            featured: Boolean(p.featured),
            isNew: Boolean(p.isNew),
            isTestItem: Boolean(p.isTestItem),
            accentColor: p.accentColor,
            reviewsJson: JSON.stringify(p.reviews || []),
            sortOrder: i,
          },
        });
    }

    for (const o of state.orders) {
      await db
        .insert(orders)
        .values({
          id: o.id,
          trackingCode: o.trackingCode,
          userId: o.userId ?? null,
          customerEmail: o.customerEmail,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          shippingAddressJson: JSON.stringify(o.shippingAddress || {}),
          itemsJson: JSON.stringify(o.items || []),
          subtotalFcfa: o.subtotalFcfa,
          discountFcfa: o.discountFcfa,
          shippingFcfa: o.shippingFcfa,
          totalFcfa: o.totalFcfa,
          promoCode: o.promoCode ?? null,
          paymentMethod: o.paymentMethod,
          paymentProvider: o.paymentProvider ?? o.paymentMethod,
          paymentStatus: o.paymentStatus,
          status: o.status,
          createdAt: o.createdAt,
        })
        .onConflictDoUpdate({
          target: orders.id,
          set: {
            status: o.status,
            paymentStatus: o.paymentStatus,
            userId: o.userId ?? null,
          },
        });
    }

    for (const a of state.restockAlerts) {
      await db
        .insert(restockAlerts)
        .values({
          id: a.id,
          productId: a.productId,
          productName: a.productName,
          size: a.size,
          email: a.email,
          createdAt: a.createdAt,
          notified: Boolean(a.notified),
        })
        .onConflictDoUpdate({
          target: restockAlerts.id,
          set: { notified: Boolean(a.notified) },
        });
    }

    for (const pc of state.promoCodes) {
      await db
        .insert(promoCodes)
        .values({
          code: pc.code,
          discountPercent: pc.discountPercent,
          active: Boolean(pc.active),
          usesCount: pc.usesCount || 0,
        })
        .onConflictDoUpdate({
          target: promoCodes.code,
          set: {
            discountPercent: pc.discountPercent,
            active: Boolean(pc.active),
            usesCount: pc.usesCount || 0,
          },
        });
    }

    for (const email of state.newsletterEmails) {
      await db
        .insert(newsletterSubscribers)
        .values({ email, createdAt: new Date().toISOString() })
        .onConflictDoNothing();
    }

    await setCloudSqlSetting('announcement', state.announcement);
    if (state.adminPasscodeHash) {
      await setCloudSqlSetting('admin_passcode_hash', state.adminPasscodeHash);
    }
    await setCloudSqlSetting('store_initialized', true);

    const userIds = state.users.map((u) => u.id);
    if (userIds.length > 0) {
      await db.delete(users).where(notInArray(users.id, userIds));
    }

    for (const u of state.users) {
      await db
        .insert(users)
        .values({
          id: u.id,
          uid: u.id,
          email: u.email,
          fullName: u.fullName,
          phone: u.phone || '',
          zodiacSign: u.zodiacSign ?? null,
          role: u.role,
          notifyDrops: Boolean(u.notifyDrops),
          notifyOrders: Boolean(u.notifyOrders),
          addressesJson: JSON.stringify(u.addresses || []),
          passwordHash: u.passwordHash,
          createdAt: u.createdAt,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: {
            email: u.email,
            fullName: u.fullName,
            phone: u.phone || '',
            zodiacSign: u.zodiacSign ?? null,
            role: u.role,
            notifyDrops: Boolean(u.notifyDrops),
            notifyOrders: Boolean(u.notifyOrders),
            addressesJson: JSON.stringify(u.addresses || []),
            passwordHash: u.passwordHash,
          },
        });
    }
  } catch (error) {
    console.error('Cloud SQL store write failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getCloudSqlAccountData(userId: string) {
  try {
    const rows = await db
      .select()
      .from(userAccountData)
      .where(eq(userAccountData.userId, userId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Cloud SQL account data read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveCloudSqlAccountData(
  userId: string,
  favoritesJson: string,
  cartJson: string,
  updatedAt: string
) {
  try {
    await db
      .insert(userAccountData)
      .values({ userId, favoritesJson, cartJson, updatedAt })
      .onConflictDoUpdate({
        target: userAccountData.userId,
        set: { favoritesJson, cartJson, updatedAt },
      });
  } catch (error) {
    console.error('Cloud SQL account data write failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteCloudSqlAccountData(userId: string) {
  try {
    await db.delete(userAccountData).where(eq(userAccountData.userId, userId));
  } catch (error) {
    console.error('Cloud SQL account data delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertFirebaseUserInCloudSql(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  try {
    const now = new Date().toISOString();
    const role =
      params.email.toLowerCase() === 'metroone110@gmail.com' ? 'admin' : 'customer';
    const result = await db
      .insert(users)
      .values({
        id: params.uid,
        uid: params.uid,
        email: params.email.toLowerCase(),
        fullName: params.fullName?.trim() || params.email.split('@')[0] || 'Client',
        phone: '',
        role,
        notifyDrops: true,
        notifyOrders: true,
        addressesJson: '[]',
        passwordHash: 'firebase-auth',
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          uid: params.uid,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getOrdersForFirebaseUid(uid: string) {
  try {
    return await db
      .select({
        id: orders.id,
        trackingCode: orders.trackingCode,
        totalFcfa: orders.totalFcfa,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(orders.createdAt));
  } catch (error) {
    console.error('Database orders query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
