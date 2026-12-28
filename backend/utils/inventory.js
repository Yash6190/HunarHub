
const Product = require("../models/products");
const Order = require("../models/Order");

// ============================================
// RESERVE STOCK
// ============================================

const reserveInventory = async (items) => {
  const reservedItems = [];

  try {
    for (const item of items) {
      const product = await Product.findOne({
        _id: item.product,
        status: "approved",
      }).select("trackInventory stock name");

      if (!product) {
        throw new Error(
          `${item.name || "A product"} is no longer available.`
        );
      }

      if (!product.trackInventory) {
        reservedItems.push({
          ...item,
          inventoryTracked: false,
        });

        continue;
      }

      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: item.product,
          status: "approved",
          trackInventory: true,
          stock: { $gte: Number(item.quantity) },
        },
        {
          $inc: {
            stock: -Number(item.quantity),
          },
        },
        { new: true }
      );

      if (!updatedProduct) {
        throw new Error(
          `Insufficient stock for ${product.name}. Please update your cart.`
        );
      }

      reservedItems.push({
        ...item,
        inventoryTracked: true,
      });
    }

    return reservedItems;
  } catch (error) {
    await releaseInventory(reservedItems);
    throw error;
  }
};

// ============================================
// RESTORE PRODUCT QUANTITIES
// ============================================

const releaseInventory = async (items) => {
  for (const item of items) {
    if (!item.inventoryTracked) continue;

    await Product.updateOne(
      { _id: item.product },
      {
        $inc: {
          stock: Number(item.quantity),
        },
      }
    );
  }
};

// ============================================
// RELEASE AN ORDER'S INVENTORY ONCE
// ============================================

const releaseOrderInventory = async (orderId) => {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      inventoryStatus: {
        $in: ["reserved", "committed"],
      },
    },
    {
      $set: {
        inventoryStatus: "released",
      },
    },
    {
      new: true,
    }
  );

  if (!order) {
    return false;
  }

  await releaseInventory(order.items);

  return true;
};

module.exports = {
  reserveInventory,
  releaseInventory,
  releaseOrderInventory,
};
