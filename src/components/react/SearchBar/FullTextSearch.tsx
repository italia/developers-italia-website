import { useState, type ChangeEvent } from "react";

import type { SearchResult, SiteLocale } from "@graphql/types";
import { SearchBar } from "./SearchBar";
import { SearchResultList } from "./SearchResultList";

const SEARCH_API_ENDPOINT = "/api/search.json";

type FullTextSearchProps = {
  locale: SiteLocale;
  labelButton: string;
  inputPlaceholder: string;
  labelForAllResult: string;
  labelForNoResult: string;
  labelForError: string;
  ariaLabelExternalLink?: string;
  ariaLabelDownloadLink?: string;
  ariaLabelInternalLink?: string;
};
export const FullTextSearch = ({
  locale,
  labelButton,
  inputPlaceholder,
  labelForAllResult,
  labelForNoResult,
  labelForError,
  ariaLabelExternalLink,
  ariaLabelDownloadLink,
  ariaLabelInternalLink,
}: FullTextSearchProps) => {
  const [value, setValue] = useState<string>("");
  const [confirmedQuery, setConfirmedQuery] = useState<string>("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const handleChange = ({
    currentTarget: { value: newValue },
  }: ChangeEvent<HTMLInputElement>) => {
    setValue(newValue);
  };

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setConfirmedQuery("");
      setError(false);
      return;
    }

    setLoading(true);
    setError(false);

    setConfirmedQuery(searchQuery);
    const url = `${SEARCH_API_ENDPOINT}?query=${encodeURIComponent(searchQuery)}&lang=${locale}`;

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `Errore HTTP: ${response.status} - Impossibile contattare l'API di ricerca.`,
        );
      }

      const data: SearchResult[] = await response.json();
      setResults(data);
    } catch (err) {
      console.error("Errore durante la ricerca:", err);
      setError(true);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white py-5 px-5 shadow rounded-2 border">
      <SearchBar
        value={value}
        handleChange={handleChange}
        handleClick={() => handleSearch(value)}
        labelButton={labelButton}
        inputPlaceholder={inputPlaceholder}
      />
      {!loading && error && (
        <p className="mb-0 pt-5 text-start" role="alert">
          {labelForError}
        </p>
      )}
      {!loading && !error && confirmedQuery && (
        <SearchResultList
          results={results}
          value={confirmedQuery}
          labelForAllResult={labelForAllResult}
          labelForNoResult={labelForNoResult}
          ariaLabelDownloadLink={ariaLabelDownloadLink}
          ariaLabelExternalLink={ariaLabelExternalLink}
          ariaLabelInternalLink={ariaLabelInternalLink}
        />
      )}
    </div>
  );
};
