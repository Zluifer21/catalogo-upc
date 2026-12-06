/**
 * Technical error details are shown only when NODE_ENV is explicitly
 * `development` or `test`. An unset or misspelled value (`prod`) hides them,
 * so a mistake in the configuration never leaks them. The API documentation
 * follows the same rule (D-47, D-56).
 */
export function showsErrorDetails(nodeEnv: string | undefined): boolean {
  const value = nodeEnv?.trim().toLowerCase();
  return value === 'development' || value === 'test';
}

/**
 * The OpenAPI documentation is public while it is published, so it has its own
 * named rule. Today it matches the error details; they may diverge later
 * (a staging environment may show errors without publishing the contract).
 */
export function exposesApiDocs(nodeEnv: string | undefined): boolean {
  return showsErrorDetails(nodeEnv);
}
