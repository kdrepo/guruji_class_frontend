import { Search } from 'lucide-react';
import React from 'react';

const SearchBar = ({ 
  onSearch, 
  placeholder = "Search..." 
}) => {
  const [query, setQuery] = React.useState('');

  const handleInputChange = (event) => {
    setQuery(event.target.value);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    onSearch(query);
  };

  return (
    <form onSubmit={handleFormSubmit} className="w-full">
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={handleInputChange}
          placeholder={placeholder}
          className="w-full px-4 py-2 rounded-full bg-backgroundLight dark:bg-backgroundDark border border-borderLight dark:border-borderDark focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="submit" className="absolute top-0 right-0 mt-3 mr-4">
          <Search className="text-gray-400" size={20} />
        </button>
      </div>
    </form>
  );
};

export default SearchBar;
