'use server';

import { collection, dbConnect } from '@/lib/dbConnect';
import { ObjectId } from 'mongodb';

export const getProduct = async () => {
  try {
    const productCollection = dbConnect(collection.PRODUCT);
    const product = await productCollection.find().sort({ _id: -1 }).toArray();
    const result = JSON.parse(JSON.stringify(product));
    return result;
  } catch (error) {
    console.error('Error fetching Product:', error);
  }
};

export const getSingleProduct = async (id) => {
  try {
    if (!id || id.length !== 24) {
      return null;
    }
    const query = { _id: new ObjectId(id) };
    const product = await dbConnect(collection.PRODUCT).findOne(query);
    if (!product) {
      return null;
    }
    return JSON.parse(JSON.stringify(product));
  } catch (error) {
    console.error('Error fetching Single Product:', error);
    return null;
  }
};
