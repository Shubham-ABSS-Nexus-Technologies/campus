import { type Mock, vi } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MockFn = Mock<(...args: any[]) => any>;

export interface PrismaMock {
  $transaction: MockFn;
  user: {
    findUnique: MockFn;
    update: MockFn;
    updateMany: MockFn;
  };
  school: {
    findUnique: MockFn;
    update: MockFn;
  };
  roleDefinition: {
    findMany: MockFn;
    update: MockFn;
    updateMany: MockFn;
  };
  busRoute: {
    findMany: MockFn;
  };
  homework: {
    count: MockFn;
    findMany: MockFn;
  };
  studentProfile: {
    findFirst: MockFn;
  };
  parentProfile: {
    findFirst: MockFn;
  };
  hostelRoom: {
    findFirst: MockFn;
    updateMany: MockFn;
  };
  hostelAllocation: {
    create: MockFn;
  };
  studentTransport: {
    findMany: MockFn;
    deleteMany: MockFn;
  };
  visitorLog: {
    findFirst: MockFn;
    create: MockFn;
    update: MockFn;
    deleteMany: MockFn;
  };
  placementDrive: {
    create: MockFn;
  };
  feePayment: {
    findMany: MockFn;
    findUnique: MockFn;
    updateMany: MockFn;
  };
  feeInvoice: {
    update: MockFn;
  };
  loginActivity: {
    create: MockFn;
  };
  auditLog: {
    create: MockFn;
  };
}

export function createPrismaMock(): PrismaMock {
  const mock: PrismaMock = {
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    school: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    roleDefinition: {
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    busRoute: {
      findMany: vi.fn(),
    },
    homework: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    studentProfile: {
      findFirst: vi.fn(),
    },
    parentProfile: {
      findFirst: vi.fn(),
    },
    hostelRoom: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    hostelAllocation: {
      create: vi.fn(),
    },
    studentTransport: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    visitorLog: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    placementDrive: {
      create: vi.fn(),
    },
    feePayment: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    feeInvoice: {
      update: vi.fn(),
    },
    loginActivity: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };

  mock.$transaction.mockImplementation(
    async (arg: ((tx: PrismaMock) => Promise<unknown>) | Promise<unknown>[]) => {
      if (typeof arg === "function") {
        return arg(mock);
      }
      return Promise.all(arg);
    }
  );

  return mock;
}
