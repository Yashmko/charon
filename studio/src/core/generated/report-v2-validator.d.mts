// Type declaration for the build-time compiled validator. The schema remains authoritative.
import type { ValidateFunction } from 'ajv';
import type { ReportV2 } from '../report';
declare const validate: ValidateFunction<ReportV2>;
export default validate;
