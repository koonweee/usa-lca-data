import { Prisma } from '../../graphql-server/node_modules/@prisma/client';
import { RawLCARecord } from './extract';
import { employerMatchingKey, resolveEmployerName } from './employer-normalize';
import { PrismaCreateInputs } from './types';
import {
  cleanText,
  textMatchingKey,
  normalizeState,
  normalizePostalCode,
  isValidUSPostalCode,
} from './field-normalize';

/**
 * Data extracted from XLSX are strings. Parse them as needed for DB entity insertion.
 */
export class DataTransformer {
  static parseDate(dateStr: string, fieldName = 'date'): Date {
    const parsedDate = new Date(dateStr);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new Error(`Invalid ${fieldName}: ${dateStr}`);
    }
    return parsedDate;
  }

  static parseBigInt(value?: string): bigint | null {
    if (!value) {
      return null;
    }
    if (isNaN(Number(value))) {
      throw new Error(`Failed to parse bigInt from ${value}`);
    }
    return BigInt(Math.round(parseFloat(value)));
  }

  /**
   * Base function for mapping a string value to an enum (eg. map raw case status to Prisma case status)
   * Throws if the provided string value does not have a mapping
   */
  static mapEnum<T>(stringValue: string, mapping: Map<string, T>): T {
    const mappedValue = mapping.get(stringValue);
    if (!mappedValue) {
      throw new Error(
        `Invalid string to enum mapping for string value: ${stringValue} and mapping ${JSON.stringify(mapping, null, 2)}`,
      );
    }
    return mappedValue;
  }

  static mapCaseStatus(status: string): Prisma.$LCADisclosurePayload['scalars']['caseStatus'] {
    const mapping = new Map<string, Prisma.$LCADisclosurePayload['scalars']['caseStatus']>([
      ['Certified', 'Certified'],
      ['Certified - Withdrawn', 'Certified___Withdrawn'],
      ['Denied', 'Denied'],
      ['Withdrawn', 'Withdrawn'],
    ]);

    return DataTransformer.mapEnum(status, mapping);
  }

  static mapVisaClass(visaClass: string): Prisma.$LCADisclosurePayload['scalars']['visaClass'] {
    const mapping = new Map<string, Prisma.$LCADisclosurePayload['scalars']['visaClass']>([
      ['H-1B', 'H_1B'],
      ['H-1B1 Chile', 'H_1B1_Chile'],
      ['H-1B1 Singapore', 'H_1B1_Singapore'],
      ['E-3 Australian', 'E_3_Australian'],
    ]);

    return DataTransformer.mapEnum(visaClass, mapping);
  }

  static mapPayUnit(unit?: string): Prisma.$LCADisclosurePayload['scalars']['wageRateOfPayUnit'] | null {
    if (!unit) {
      return null;
    }
    const mapping = new Map<string, Prisma.$LCADisclosurePayload['scalars']['wageRateOfPayUnit']>([
      ['Hour', 'Hour'],
      ['Week', 'Week'],
      ['Bi-Weekly', 'Bi_Weekly'],
      ['Month', 'Month'],
      ['Year', 'Year'],
    ]);

    return DataTransformer.mapEnum(unit, mapping);
  }

  private transformForPrisma(record: RawLCARecord): PrismaCreateInputs {
    const {
      /** Case details */
      CASE_NUMBER,
      CASE_STATUS,
      VISA_CLASS,
      RECEIVED_DATE,
      DECISION_DATE,

      /** Job details */
      JOB_TITLE,
      SOC_CODE,
      SOC_TITLE,
      BEGIN_DATE,

      /** Wage details */
      WAGE_RATE_OF_PAY_FROM,
      WAGE_RATE_OF_PAY_TO,
      WAGE_UNIT_OF_PAY,
      PREVAILING_WAGE,
      PW_UNIT_OF_PAY,

      /** Employer details */
      EMPLOYER_NAME,
      TRADE_NAME_DBA,
      EMPLOYER_ADDRESS1,
      EMPLOYER_ADDRESS2,
      EMPLOYER_CITY,
      EMPLOYER_STATE,
      EMPLOYER_POSTAL_CODE,
      EMPLOYER_COUNTRY,
      EMPLOYER_PROVINCE,
      EMPLOYER_PHONE,
      EMPLOYER_PHONE_EXT,
      NAICS_CODE,
    } = record;

    const decimal = (value?: string) => (value?.trim() ? new Prisma.Decimal(value).toDecimalPlaces(4) : null);
    const count = (value?: string) => {
      if (!value?.trim()) return null;
      const n = Number(value);
      if (!Number.isSafeInteger(n) || n < 0) throw Error('Invalid position count for ' + CASE_NUMBER);
      return n;
    };
    const unit = DataTransformer.mapPayUnit(WAGE_UNIT_OF_PAY);
    const from = decimal(WAGE_RATE_OF_PAY_FROM);
    const to = decimal(WAGE_RATE_OF_PAY_TO);
    const flags: string[] = [];
    const annualFactor = { Year: 1, Month: 12, Hour: 2080, Week: 52, Bi_Weekly: 26 };
    if (!unit || !from || from.lte(0)) flags.push('missing-pay');
    else if (unit !== 'Year' && from.mul(annualFactor[unit]).gt(2000000)) flags.push('review-unit');
    if (from && to && to.gt(0) && to.lt(from)) flags.push('inverted-range');
    const fullTime = record.FULL_TIME_POSITION?.trim().toUpperCase();
    const positions = count(record.TOTAL_WORKER_POSITIONS);
    const intents = [
      record.NEW_EMPLOYMENT,
      record.CONTINUED_EMPLOYMENT,
      record.CHANGE_PREVIOUS_EMPLOYMENT,
      record.NEW_CONCURRENT_EMPLOYMENT,
      record.CHANGE_EMPLOYER,
      record.AMENDED_PETITION,
    ].map(count);
    if (
      positions !== null &&
      intents.every((n) => n !== null) &&
      intents.reduce<number>((a, b) => a + (b ?? 0), 0) !== positions
    )
      flags.push('position-mismatch');
    if (fullTime && !['Y', 'N'].includes(fullTime)) flags.push('unknown-schedule');
    if (
      record.WORKSITE_CITY?.trim().toUpperCase() === 'LHLKKH' &&
      normalizeState(record.WORKSITE_STATE) === 'AK'
    )
      flags.push('review-city');

    const employer: PrismaCreateInputs['employer'] = {
      naicsCode: NAICS_CODE,
      name: resolveEmployerName(EMPLOYER_NAME),
      normalizedName: employerMatchingKey(EMPLOYER_NAME),
      city: cleanText(EMPLOYER_CITY),
      normalizedCity: textMatchingKey(EMPLOYER_CITY),
      state: normalizeState(EMPLOYER_STATE),
      postalCode: normalizePostalCode(EMPLOYER_POSTAL_CODE),
      postalCodeValid: isValidUSPostalCode(normalizePostalCode(EMPLOYER_POSTAL_CODE)),
    };

    const socJob: PrismaCreateInputs['socJob'] = {
      code: SOC_CODE,
      title: SOC_TITLE,
    };

    const jobTitle = cleanText(JOB_TITLE ?? '') || null;
    const worksiteCity = record.WORKSITE_CITY == null ? null : cleanText(record.WORKSITE_CITY);
    const worksitePostalCode =
      record.WORKSITE_POSTAL_CODE == null ? null : normalizePostalCode(record.WORKSITE_POSTAL_CODE);
    const lcaDisclosure: PrismaCreateInputs['lcaDisclosure'] = {
      caseNumber: CASE_NUMBER,
      jobTitle,
      normalizedJobTitle: textMatchingKey(jobTitle ?? '') || null,
      worksiteCity,
      normalizedWorksiteCity: worksiteCity == null ? null : textMatchingKey(worksiteCity) || null,
      worksiteState: normalizeState(record.WORKSITE_STATE),
      worksitePostalCode,
      worksitePostalCodeValid: worksitePostalCode == null ? null : isValidUSPostalCode(worksitePostalCode),
      fullTimePosition: fullTime === 'Y' ? true : fullTime === 'N' ? false : null,
      originalCertDate: record.ORIGINAL_CERT_DATE
        ? DataTransformer.parseDate(record.ORIGINAL_CERT_DATE, 'ORIGINAL_CERT_DATE')
        : null,
      offeredFrom: from,
      offeredTo: to,
      prevailingAmount: decimal(PREVAILING_WAGE),
      prevailingWageRateOfPayUnit: DataTransformer.mapPayUnit(PW_UNIT_OF_PAY),
      totalPositions: positions,
      newEmployment: intents[0],
      continuedEmployment: intents[1],
      changePreviousEmployment: intents[2],
      newConcurrentEmployment: intents[3],
      changeEmployer: intents[4],
      amendedPetition: intents[5],
      qualityFlags: flags,
      receivedDate: DataTransformer.parseDate(RECEIVED_DATE, 'RECEIVED_DATE'),
      decisionDate: DECISION_DATE ? DataTransformer.parseDate(DECISION_DATE, 'DECISION_DATE') : null,
      beginDate: DataTransformer.parseDate(BEGIN_DATE, 'BEGIN_DATE'),
      wageRateOfPayFrom: DataTransformer.parseBigInt(WAGE_RATE_OF_PAY_FROM),
      wageRateOfPayTo: DataTransformer.parseBigInt(WAGE_RATE_OF_PAY_TO),
      prevailingWageRateOfPay: DataTransformer.parseBigInt(PREVAILING_WAGE),
      wageRateOfPayUnit: unit,
      caseStatus: DataTransformer.mapCaseStatus(CASE_STATUS),
      visaClass: DataTransformer.mapVisaClass(VISA_CLASS),
    };

    return {
      employer,
      socJob,
      lcaDisclosure,
    };
  }

  async transformData(rawRecords: RawLCARecord[]): Promise<PrismaCreateInputs[]> {
    console.log(`Transforming ${rawRecords.length} raw records...`);
    return rawRecords.map(this.transformForPrisma);
  }
}
