
interface FilterPanelProps {
    onSearch: (filters: any) => void;
}

function FilterPanel({ onSearch }: FilterPanelProps) {
    const [filters, setFilters] = useState({
        source: '',
        tableName: '',
        columnName: '',
        comment: '',
        metadata: ''
    });

    const handleSearch = () => {
        onSearch(filters);
    };

    const handleClear = () => {
        const empty = { source: '', tableName: '', columnName: '', comment: '', metadata: '' };
        setFilters(empty);
        onSearch(empty);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    return (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-6 gap-4" onKeyDown={handleKeyDown}>
            <FilterInput
                placeholder="來源名稱..."
                label="數據源"
                value={filters.source}
                onChange={(v: string) => setFilters(prev => ({ ...prev, source: v }))} // Fix: was url -> source
                icon={Database}
            />
            <FilterInput
                placeholder="此欄位名稱..."
                label="資料表名稱"
                value={filters.tableName}
                onChange={(v: string) => setFilters(prev => ({ ...prev, tableName: v }))}
            />
            <FilterInput
                placeholder="搜尋欄位..."
                label="欄位名稱"
                value={filters.columnName}
                onChange={(v: string) => setFilters(prev => ({ ...prev, columnName: v }))}
            />
            <FilterInput
                placeholder="搜尋註解..."
                label="欄位註解"
                value={filters.comment}
                onChange={(v: string) => setFilters(prev => ({ ...prev, comment: v }))}
            />
            <FilterInput
                placeholder="搜尋元數據 (名稱/描述)..."
                label="Metadata 數據"
                value={filters.metadata}
                onChange={(v: string) => setFilters(prev => ({ ...prev, metadata: v }))}
                icon={Database}
            />

            {/* Search Actions */}
            <div className="flex items-end gap-2">
                <button
                    onClick={handleSearch}
                    className="flex-1 bg-blue-600 text-white py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-1"
                >
                    <Search className="w-4 h-4" /> 查詢
                </button>
                <button
                    onClick={handleClear}
                    className="px-3 py-2 bg-slate-100 text-slate-600 rounded-md text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                    清除
                </button>
            </div>
        </div>
    );
}
