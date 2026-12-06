import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Opts a route out of the global session guard. Every other route requires a session. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
