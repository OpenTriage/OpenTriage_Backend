/**
 * GitHub API Client Helpers
 *
 * Thin, strongly-typed wrappers around @octokit/rest.
 * Each function accepts a pre-created Octokit instance so callers control
 * which user's access token is used.
 */

import { Octokit } from "@octokit/rest";

/** Create an Octokit instance authenticated with the provided access token. */
export function createGitHubClient(accessToken: string): Octokit {
  return new Octokit({ auth: accessToken });
}

/** Fetch all issues and PRs authored by a user (up to 200 of each). */
export async function fetchUserContributions(octokit: Octokit, username: string) {
  const allIssues: any[] = [];
  const allPRs: any[] = [];

  for (let page = 1; page <= 2; page++) {
    const r = await octokit.search.issuesAndPullRequests({
      q: `author:${username} is:issue`,
      per_page: 100,
      page,
      sort: "created",
      order: "desc",
    });
    allIssues.push(...r.data.items);
    if (r.data.items.length < 100) break;
  }

  for (let page = 1; page <= 2; page++) {
    const r = await octokit.search.issuesAndPullRequests({
      q: `author:${username} is:pr`,
      per_page: 100,
      page,
      sort: "created",
      order: "desc",
    });
    allPRs.push(...r.data.items);
    if (r.data.items.length < 100) break;
  }

  return { issues: allIssues, prs: allPRs };
}

/** Fetch all comments on a specific issue or PR. */
export async function fetchIssueComments(
  octokit: Octokit,
  owner: string,
  repo: string,
  issueNumber: number
) {
  const r = await octokit.issues.listComments({
    owner,
    repo,
    issue_number: issueNumber,
    per_page: 100,
  });
  return r.data;
}

/** Fetch metadata for a single repository. */
export async function fetchRepository(octokit: Octokit, owner: string, repo: string) {
  const r = await octokit.repos.get({ owner, repo });
  return r.data;
}

/** Fetch all repositories owned by a user (up to 1 000). */
export async function fetchAllUserRepositories(octokit: Octokit, username: string) {
  const all: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const r = await octokit.repos.listForUser({
      username,
      per_page: 100,
      page,
      sort: "updated",
    });
    all.push(...r.data);
    if (r.data.length < 100) break;
  }
  return all;
}

/** Post a comment on a GitHub issue or PR. */
export async function createIssueComment(
  octokit: Octokit,
  owner: string,
  repo: string,
  issueNumber: number,
  body: string
) {
  const r = await octokit.issues.createComment({
    owner,
    repo,
    issue_number: issueNumber,
    body,
  });
  return r.data;
}

/** Add assignees to an issue or PR. */
export async function addIssueAssignees(
  octokit: Octokit,
  owner: string,
  repo: string,
  issueNumber: number,
  assignees: string[]
) {
  const r = await octokit.issues.addAssignees({
    owner,
    repo,
    issue_number: issueNumber,
    assignees,
  });
  return r.data;
}

/** Fetch rich contribution statistics via the GitHub GraphQL API. */
export async function fetchContributionStats(octokit: Octokit, username: string) {
  const query = `
    query($username: String!) {
      user(login: $username) {
        contributionsCollection {
          contributionCalendar { totalContributions }
          totalIssueContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalRepositoryContributions
        }
        repositories(first: 100, ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]) {
          totalCount
        }
        pullRequests(first: 100) {
          totalCount
          nodes { state merged }
        }
        issues(first: 100) {
          totalCount
          nodes { state }
        }
      }
    }
  `;
  return octokit.graphql<any>(query, { username });
}
