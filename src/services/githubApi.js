import axios from "axios";

const GITHUB_API_BASE_URL = "/api/github";

export const MAX_REPO_PAGES = 5;
export const REPOS_PER_PAGE = 100;
export const MAX_FETCHED_REPOS = MAX_REPO_PAGES * REPOS_PER_PAGE;

const githubClient = axios.create({
  baseURL: GITHUB_API_BASE_URL,
  timeout: 16000,
});

function isCanceled(error) {
  return (
    error?.code === "ERR_CANCELED" ||
    error?.name === "CanceledError" ||
    error?.name === "AbortError"
  );
}

export function getGithubErrorMessage(error) {
  const status = error?.response?.status;
  const apiMessage = error?.response?.data?.message;

  if (status === 404) {
    return "GitHub could not find that user or public resource. Check the username and try again.";
  }

  if ((status === 403 || status === 429) &&
      error.response.headers?.["x-ratelimit-remaining"] === "0") {
    const reset = Number(error.response.headers["x-ratelimit-reset"]);
    if (reset > 0) {
      return `The GitHub API quota is exhausted. It resets at ${new Date(reset * 1000).toLocaleTimeString()}.`;
    }
  }

  if (typeof apiMessage === "string" && apiMessage.trim()) return apiMessage;

  if (error?.code === "ERR_NETWORK") {
    return "The browser could not reach the dashboard API. Check that the frontend and backend are running.";
  }

  if (error?.code === "ECONNABORTED") {
    return "The dashboard API request timed out. Please try again.";
  }

  return status
    ? `The dashboard API returned HTTP ${status}.`
    : "The dashboard API request failed. Please try again.";
}

function throwFormattedError(error) {
  if (isCanceled(error)) {
    throw error;
  }

  if (
    error instanceof Error &&
    !error.response &&
    !error.isAxiosError &&
    !error.code
  ) {
    throw error;
  }

  const formatted = new Error(getGithubErrorMessage(error));
  formatted.status = error?.response?.status;
  formatted.original = error;
  throw formatted;
}

export async function getUser(username, { signal } = {}) {
  try {
    const { data } = await githubClient.get(`/users/${encodeURIComponent(username)}`, {
      signal,
    });

    return data;
  } catch (error) {
    throwFormattedError(error);
  }
}

export async function getRepositories(username, { signal } = {}) {
  try {
    const repositories = [];

    for (let page = 1; page <= MAX_REPO_PAGES; page += 1) {
      if (signal?.aborted) {
        const abortError = new Error("canceled");
        abortError.code = "ERR_CANCELED";
        abortError.name = "CanceledError";
        throw abortError;
      }

      const { data } = await githubClient.get(
        `/users/${encodeURIComponent(username)}/repos`,
        {
          signal,
          params: {
            per_page: REPOS_PER_PAGE,
            page,
            sort: "updated",
            direction: "desc",
          },
        }
      );

      if (!Array.isArray(data)) {
        throw new Error("GitHub returned an unexpected response for repositories.");
      }

      repositories.push(...data);

      if (data.length < REPOS_PER_PAGE) {
        break;
      }
    }

    return repositories;
  } catch (error) {
    throwFormattedError(error);
  }
}

export async function getUserEvents(username, { signal } = {}) {
  try {
    const { data } = await githubClient.get(
      `/users/${encodeURIComponent(username)}/events/public`,
      {
        signal,
        params: {
          per_page: 100,
        },
      }
    );

    if (!Array.isArray(data)) throw new Error("GitHub returned an unexpected response for public activity.");
    return data;
  } catch (error) {
    throwFormattedError(error);
  }
}

export async function getRateLimit({ signal } = {}) {
  try {
    const { data } = await githubClient.get("/rate_limit", { signal });
    return data;
  } catch (error) {
    throwFormattedError(error);
  }
}

export function isPartialRepositoryList(user, repositories = []) {
  const publicRepos = user?.public_repos ?? 0;
  return repositories.length < publicRepos;
}
