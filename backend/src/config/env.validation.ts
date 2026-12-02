import { plainToInstance } from 'class-transformer'
import {
    IsIn,
    IsInt,
    IsString,
    Matches,
    Max,
    Min,
    validateSync,
    ValidationError,
} from 'class-validator'

export const APPLICATION_ENVIRONMENTS = ['development', 'test', 'production'] as const

export type ApplicationEnvironment = (typeof APPLICATION_ENVIRONMENTS)[number]

const POSTGRES_URL_PATTERN = /^postgres(?:ql)?:\/\/\S+$/
const HTTP_ORIGIN_PATTERN = /^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?$/
const AGENT_ID_PATTERN = /^A-\d{4}$/
const BASE64_32_BYTE_KEY_PATTERN = /^[A-Za-z0-9+/]{43}=$/

export class EnvironmentVariables {
    @IsIn(APPLICATION_ENVIRONMENTS)
    NODE_ENV: ApplicationEnvironment = 'development'

    @IsString()
    @Matches(POSTGRES_URL_PATTERN)
    DATABASE_URL!: string

    @IsInt()
    @Min(1)
    @Max(50)
    DATABASE_CONNECTION_LIMIT!: number

    @IsInt()
    @Min(1)
    @Max(30)
    DATABASE_POOL_TIMEOUT_SECONDS!: number

    @IsInt()
    @Min(1)
    @Max(30)
    DATABASE_CONNECT_TIMEOUT_SECONDS!: number

    @IsInt()
    @Min(0)
    @Max(65_535)
    PORT!: number

    @IsString()
    @Matches(HTTP_ORIGIN_PATTERN)
    CORS_ORIGIN!: string

    @IsInt()
    @Min(0)
    @Max(5)
    TRUST_PROXY_HOPS!: number

    @IsString()
    @Matches(AGENT_ID_PATTERN)
    TEST_AGENT_ID!: string

    @IsString()
    @Matches(BASE64_32_BYTE_KEY_PATTERN, {
        message: 'PERSONAL_DATA_ENCRYPTION_KEY must be 32 random bytes encoded in base64',
    })
    PERSONAL_DATA_ENCRYPTION_KEY!: string

    @IsInt()
    @Min(1)
    RATE_LIMIT_READS_PER_MINUTE!: number

    @IsInt()
    @Min(1)
    RATE_LIMIT_WRITES_PER_MINUTE!: number
}

const describeErrors = (errors: readonly ValidationError[]): string =>
    errors
        .map(error => `${error.property}: ${Object.values(error.constraints ?? {}).join(', ')}`)
        .join('; ')

export const validateEnvironment = (config: Record<string, unknown>): EnvironmentVariables => {
    const environment = plainToInstance(EnvironmentVariables, config, {
        enableImplicitConversion: true,
    })
    const errors = validateSync(environment, { skipMissingProperties: false })
    if (errors.length > 0) {
        throw new Error(`Invalid environment variables: ${describeErrors(errors)}`)
    }
    return environment
}
