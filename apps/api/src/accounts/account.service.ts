import { AccountRoleCode } from "../generated/prisma/enums.ts";
import { ApiError } from "../errors/api-error.js";
import type { AccountProvisioningRepository } from "./account.repository.js";

export interface VerifiedMobile {
  mobileNumber: string;
  verifiedAt: Date;
}

export interface MobileOtpVerifier {
  verify(input: {
    mobileNumber: string;
    code: string;
  }): Promise<VerifiedMobile | null>;
}

export interface CustomerRegistrationInput {
  fullName: string;
  mobileNumber: string;
  otpCode: string;
}

export interface SellerRegistrationInput extends CustomerRegistrationInput {
  nationalId: string;
  businessInformation: string;
}

function requiredText(
  value: unknown,
  field: string,
  maxLength?: number
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, "VALIDATION_ERROR", `${field} is required`);
  }

  const normalized = value.trim();

  if (
    normalized.length === 0 ||
    (maxLength !== undefined && normalized.length > maxLength)
  ) {
    throw new ApiError(400, "VALIDATION_ERROR", `${field} is invalid`);
  }

  return normalized;
}

function verifiedAtDate(value: Date): Date {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new ApiError(
      401,
      "OTP_VERIFICATION_FAILED",
      "OTP verification failed"
    );
  }

  return value;
}

export class AccountService {
  constructor(
    private readonly repository: AccountProvisioningRepository,
    private readonly otpVerifier?: MobileOtpVerifier
  ) {}

  async registerCustomer(input: CustomerRegistrationInput) {
    const fullName = requiredText(input.fullName, "fullName", 160);
    const mobileNumber = requiredText(input.mobileNumber, "mobileNumber", 32);
    const otpCode = requiredText(input.otpCode, "otpCode");
    const verifiedMobile = await this.verifyMobile(mobileNumber, otpCode);

    return this.repository.createCustomerAccount({
      fullName,
      mobileNumber: verifiedMobile.mobileNumber,
      mobileVerifiedAt: verifiedAtDate(verifiedMobile.verifiedAt)
    });
  }

  async registerSeller(input: SellerRegistrationInput) {
    const fullName = requiredText(input.fullName, "fullName", 160);
    const mobileNumber = requiredText(input.mobileNumber, "mobileNumber", 32);
    const otpCode = requiredText(input.otpCode, "otpCode");
    const nationalId = requiredText(input.nationalId, "nationalId", 32);
    const businessInformation = requiredText(
      input.businessInformation,
      "businessInformation"
    );
    const verifiedMobile = await this.verifyMobile(mobileNumber, otpCode);

    return this.repository.createSellerRegistration({
      fullName,
      mobileNumber: verifiedMobile.mobileNumber,
      mobileVerifiedAt: verifiedAtDate(verifiedMobile.verifiedAt),
      nationalId,
      businessInformation
    });
  }

  assignRole(accountId: string, role: AccountRoleCode) {
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(accountId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "accountId is invalid");
    }

    return this.repository.assignRole(accountId, role);
  }

  private async verifyMobile(
    mobileNumber: string,
    code: string
  ): Promise<VerifiedMobile> {
    if (!this.otpVerifier) {
      throw new ApiError(
        503,
        "OTP_PROVIDER_NOT_CONFIGURED",
        "Mobile OTP verification is not configured"
      );
    }

    const verifiedMobile = await this.otpVerifier.verify({ mobileNumber, code });

    if (
      !verifiedMobile ||
      verifiedMobile.mobileNumber !== mobileNumber ||
      !(verifiedMobile.verifiedAt instanceof Date) ||
      !Number.isFinite(verifiedMobile.verifiedAt.getTime())
    ) {
      throw new ApiError(
        401,
        "OTP_VERIFICATION_FAILED",
        "OTP verification failed"
      );
    }

    return verifiedMobile;
  }
}
