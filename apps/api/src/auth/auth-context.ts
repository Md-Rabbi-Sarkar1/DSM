import type { AccountRoleCode } from "../generated/prisma/enums.ts";

export interface AuthenticatedAccount {
  accountId: string;
  roles: readonly AccountRoleCode[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedAccount;
    }
  }
}
