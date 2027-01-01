import { MongoClient, ServerApiVersion } from 'mongodb';

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

export const collection = {
  PRODUCT: 'product',
  USER: 'user',
  SALE: 'sales',
  EMPLOYEE: 'employees',
  ORDER: 'orders',
  CHAT: 'chats',
  CHAT_CUSTOMER: 'chat_customers',
  CUSTOMER_LEDGER: 'customer_ledger',
  PRESCRIPTION: 'prescriptions',
};

const client = uri
  ? new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    })
  : null;

export const dbConnect = (cname) => {
  if (!client) {
    throw new Error('MONGODB_URI environment variable is not set');
  }
  return client.db(dbName).collection(cname);
};
