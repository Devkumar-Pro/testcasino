/** OWASP-recommended argon2id baseline (19 MiB, t=2, p=1). Argon2id is the library default. */
export const ARGON2_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
