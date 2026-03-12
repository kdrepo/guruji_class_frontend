import React, { useState } from 'react';

const Tabs = ({ tabs }) => {
  const [activeTabIndex, setActiveTabIndex] = useState(0);

  return (
    <div>
      <div className="flex border-b border-borderLight dark:border-borderDark">
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            className={`py-2 px-4 text-sm font-medium ${
              activeTabIndex === index
                ? 'border-b-2 border-primary text-primary'
                : 'text-textSecondaryLight dark:text-textSecondaryDark'
            }`}
            onClick={() => setActiveTabIndex(index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="py-4">
        {tabs[activeTabIndex].content}
      </div>
    </div>
  );
};

export default Tabs;
