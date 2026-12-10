import type { Server as SocketIOServer } from 'socket.io';
import { logger } from '../lib/logger.js';
import type { OrderRecord } from '../types/domain.js';

let ioInstance: SocketIOServer | null = null;

export function registerSocketServer(io: SocketIOServer): void {
  ioInstance = io;

  io.on('connection', (socket) => {
    socket.join('menu:public');
    logger.debug({ socketId: socket.id }, 'Socket joined menu:public');

    socket.on('order:subscribe', (payload: { orderId?: string }) => {
      if (payload?.orderId && typeof payload.orderId === 'string') {
        socket.join(`order:${payload.orderId}`);
      }
    });

    socket.on('staff:join', () => {
      // RISK: In production multi-tenant deploys, verify staff JWT cookie on handshake before joining staff:orders.
      socket.join('staff:orders');
    });

    socket.on('disconnect', () => {
      logger.debug({ socketId: socket.id }, 'Socket disconnected');
    });
  });
}

export function emitOrderCreated(order: OrderRecord): void {
  if (!ioInstance) return;
  ioInstance.to('staff:orders').emit('order:created', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    customerName: order.customer.name,
    itemsCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    grandTotal: order.grandTotal,
    createdAt: order.createdAt,
  });
}

export function emitOrderStatus(order: OrderRecord): void {
  if (!ioInstance) return;
  const payload = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    updatedAt: order.updatedAt,
  };
  ioInstance.to(`order:${order.id}`).emit('order:status', payload);
  ioInstance.to(`order:${order.orderNumber}`).emit('order:status', payload);
  ioInstance.to('staff:orders').emit('order:status', payload);
}

export function emitMenuAvailability(payload: {
  menuItemSlug: string;
  isAvailable: boolean;
  optionUpdates?: { stepId: string; optionId: string; available: boolean }[];
}): void {
  if (!ioInstance) return;
  ioInstance.to('menu:public').emit('menu:availability', payload);
}
