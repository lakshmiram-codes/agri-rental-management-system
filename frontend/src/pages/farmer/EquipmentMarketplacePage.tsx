import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  MapPin,
  RefreshCw,
  Star,
  Tractor,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import { equipmentService } from '@/services';
import type {
  ApiError,
  BackendEquipmentResponse,
  Equipment,
  EquipmentAvailabilityResponse,
  EquipmentCategory,
  EquipmentCategoryResponse,
} from '@/types';
import { EQUIPMENT_CATEGORIES } from '@/utils/constants';
import { formatCurrency } from '@/utils/format';

const PAGE_SIZE = 6;

function mapBackendEquipment(item: BackendEquipmentResponse): Equipment {
  return {
    id: item.id,
    ownerId: item.ownerBusinessId,
    ownerName: item.ownerBusinessName,
    ownerBusinessName: item.ownerBusinessName,
    name: item.name,
    category: (item.categoryDisplayName || 'Other') as EquipmentCategory,
    model: item.model,
    description: item.description ?? '',
    rentalPricePerHour: Number(item.rentalPricePerHour ?? item.rentalPrice ?? 0),
    rentalPricePerAcre:
      item.rentalPricePerAcre !== null && item.rentalPricePerAcre !== undefined
        ? Number(item.rentalPricePerAcre)
        : undefined,
    location: item.location,
    quantityTotal: item.quantityTotal,
    quantityAvailable: item.quantityAvailable,
    availability: item.availability,
    maintenanceStatus: item.maintenanceStatus,
    imageUrl: item.imageUrl ?? undefined,
    horsepower: item.horsepower ?? undefined,
    yearOfManufacture: item.yearOfManufacture ?? undefined,
    fuelType: item.fuelType ?? undefined,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function EquipmentMarketplacePage() {
  const { equipment, isPreviewMode } = useAppData();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [priceFilter, setPriceFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('ALL');
  const [livePage, setLivePage] = useState(1);

  const [liveItems, setLiveItems] = useState<Equipment[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [categories, setCategories] = useState<EquipmentCategoryResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [availabilityInfo, setAvailabilityInfo] = useState<EquipmentAvailabilityResponse | null>(
    null
  );
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const debouncedSearch = useDebounce(search, 250);

  useEffect(() => {
    if (isPreviewMode) return;
    equipmentService
      .getCategories()
      .then((res) => setCategories(res.data))
      .catch(() => {
        // Fallback silently to default category list if categories endpoint fails
      });
  }, [isPreviewMode]);

  const loadLiveEquipment = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      let minPrice: number | undefined;
      let maxPrice: number | undefined;
      if (priceFilter === 'UNDER_700') maxPrice = 699.99;
      if (priceFilter === '700_1200') {
        minPrice = 700;
        maxPrice = 1200;
      }
      if (priceFilter === 'OVER_1200') minPrice = 1200.01;

      const mappedSort =
        sortBy === 'PRICE_ASC'
          ? 'price_asc'
          : sortBy === 'PRICE_DESC'
            ? 'price_desc'
            : sortBy === 'NAME'
              ? 'name'
              : sortBy === 'NEWEST'
                ? 'newest'
                : undefined;

      const res = await equipmentService.getEquipment({
        search: debouncedSearch.trim() || undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        location: locationFilter !== 'ALL' ? locationFilter : undefined,
        availability: availabilityFilter !== 'ALL' ? availabilityFilter : undefined,
        minPrice,
        maxPrice,
        sortBy: mappedSort,
        page: Math.max(0, livePage - 1),
        size: PAGE_SIZE,
      });

      setLiveItems(res.data.items.map(mapBackendEquipment));
      setLiveTotal(res.data.total);
      setLiveTotalPages(Math.max(1, res.data.totalPages));
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Failed to load equipment marketplace.');
    } finally {
      setLoading(false);
    }
  }, [
    isPreviewMode,
    debouncedSearch,
    categoryFilter,
    locationFilter,
    availabilityFilter,
    priceFilter,
    sortBy,
    livePage,
  ]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveEquipment();
    }
  }, [isPreviewMode, loadLiveEquipment]);

  const sourceList = isPreviewMode ? equipment : liveItems;

  const locations = useMemo(() => {
    const unique = Array.from(new Set(sourceList.map((item) => item.location)));
    return unique.sort().map((loc) => ({ value: loc, label: loc }));
  }, [sourceList]);

  const filteredPreview = useMemo(() => {
    if (!isPreviewMode) return [];
    const query = debouncedSearch.trim().toLowerCase();
    const list = equipment.filter((item) => {
      if (query) {
        const hay = `${item.name} ${item.category} ${item.ownerBusinessName} ${item.location} ${item.model}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (locationFilter !== 'ALL' && item.location !== locationFilter) return false;
      if (availabilityFilter !== 'ALL' && item.availability !== availabilityFilter) return false;
      if (priceFilter === 'UNDER_700' && item.rentalPricePerHour >= 700) return false;
      if (
        priceFilter === '700_1200' &&
        (item.rentalPricePerHour < 700 || item.rentalPricePerHour > 1200)
      ) {
        return false;
      }
      if (priceFilter === 'OVER_1200' && item.rentalPricePerHour <= 1200) return false;
      return true;
    });

    if (sortBy === 'PRICE_ASC') {
      return [...list].sort((a, b) => a.rentalPricePerHour - b.rentalPricePerHour);
    }
    if (sortBy === 'PRICE_DESC') {
      return [...list].sort((a, b) => b.rentalPricePerHour - a.rentalPricePerHour);
    }
    if (sortBy === 'RATING_DESC') {
      return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    }
    return list;
  }, [
    isPreviewMode,
    equipment,
    debouncedSearch,
    categoryFilter,
    locationFilter,
    availabilityFilter,
    priceFilter,
    sortBy,
  ]);

  const previewPagination = usePagination(filteredPreview, PAGE_SIZE);

  const displayedItems = isPreviewMode ? previewPagination.paginatedItems : liveItems;
  const currentPage = isPreviewMode ? previewPagination.currentPage : livePage;
  const totalPages = isPreviewMode ? previewPagination.totalPages : liveTotalPages;
  const totalItems = isPreviewMode ? previewPagination.totalItems : liveTotal;
  const startIndex = isPreviewMode
    ? previewPagination.startIndex
    : totalItems === 0
      ? 0
      : (livePage - 1) * PAGE_SIZE + 1;
  const endIndex = isPreviewMode
    ? previewPagination.endIndex
    : Math.min(livePage * PAGE_SIZE, totalItems);

  const resetPage = () => {
    if (isPreviewMode) {
      previewPagination.resetPage();
    } else {
      setLivePage(1);
    }
  };

  const handleOpenDetails = (item: Equipment) => {
    setSelectedEquipment(item);
    setAvailabilityInfo(null);
    if (!isPreviewMode) {
      setLoadingAvailability(true);
      equipmentService
        .checkAvailability(item.id)
        .then((res) => setAvailabilityInfo(res.data))
        .catch(() => setAvailabilityInfo(null))
        .finally(() => setLoadingAvailability(false));
    }
  };

  const handleBookNow = (item: Equipment) => {
    navigate(`/farmer/book?equipmentId=${encodeURIComponent(item.id)}`);
  };

  const categoryOptions =
    !isPreviewMode && categories.length > 0
      ? categories.map((c) => ({ value: c.code, label: c.displayName }))
      : EQUIPMENT_CATEGORIES.map((c) => ({ value: c, label: c }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment Marketplace"
        description={
          isPreviewMode
            ? 'Sample rental listings for sample. Availability shown is static local preview state, not live inventory.'
            : 'Browse agricultural machines available from verified rental owners (text-based service zones).'
        }
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Catalog" showDot={false} />
          ) : undefined
        }
      />

      {/* Filter Toolbar */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                resetPage();
              }}
              placeholder="Search machine, category, vendor, or zone..."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-7 md:justify-end">
            <FilterDropdown
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                resetPage();
              }}
              allLabel="All Categories"
              ariaLabel="Filter by category"
              options={categoryOptions}
            />
            <FilterDropdown
              value={locationFilter}
              onChange={(val) => {
                setLocationFilter(val);
                resetPage();
              }}
              allLabel="All Locations"
              ariaLabel="Filter by location"
              options={locations}
            />
            <FilterDropdown
              value={availabilityFilter}
              onChange={(val) => {
                setAvailabilityFilter(val);
                resetPage();
              }}
              allLabel="Any Status"
              ariaLabel="Filter by availability"
              options={[
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'BOOKED', label: 'Booked' },
                { value: 'IN_USE', label: 'In Use' },
                { value: 'MAINTENANCE', label: 'Maintenance' },
              ]}
            />
            <FilterDropdown
              value={priceFilter}
              onChange={(val) => {
                setPriceFilter(val);
                resetPage();
              }}
              allLabel="Any Price"
              ariaLabel="Filter by price"
              options={[
                { value: 'UNDER_700', label: 'Under ₹700/hr' },
                { value: '700_1200', label: '₹700 – ₹1,200/hr' },
                { value: 'OVER_1200', label: 'Above ₹1,200/hr' },
              ]}
            />
            <FilterDropdown
              value={sortBy}
              onChange={(val) => {
                setSortBy(val);
                resetPage();
              }}
              allLabel="Sort: Default"
              ariaLabel="Sort equipment"
              options={
                isPreviewMode
                  ? [
                      { value: 'PRICE_ASC', label: 'Price: Low to High' },
                      { value: 'PRICE_DESC', label: 'Price: High to Low' },
                      { value: 'RATING_DESC', label: 'Highest Rated' },
                    ]
                  : [
                      { value: 'PRICE_ASC', label: 'Price: Low to High' },
                      { value: 'PRICE_DESC', label: 'Price: High to Low' },
                      { value: 'NAME', label: 'Name (A–Z)' },
                      { value: 'NEWEST', label: 'Newest Listings' },
                    ]
              }
            />
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveEquipment()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode && loading ? (
        <LoadingSpinner label="Loading equipment marketplace..." />
      ) : displayedItems.length === 0 ? (
        <EmptyState
          title="No matching equipment found"
          description="Try broadening your search keywords or resetting the category, location, and price filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {displayedItems.map((item) => {
              const isUnavailable = item.availability !== 'AVAILABLE' || item.quantityAvailable === 0;
              return (
                <article key={item.id} className="card card-hover flex flex-col overflow-hidden">
                  <div className="flex h-36 items-center justify-between bg-agri-50 px-5 border-b border-agri-100">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-agri-700 shadow-sm ring-1 ring-agri-200">
                      <Tractor className="h-8 w-8" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <StatusBadge status={item.availability} />
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                        {item.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900 leading-snug">
                        {item.name}
                      </h3>
                      {item.rating !== undefined && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                          {item.rating.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {item.ownerBusinessName} · {item.model}
                    </p>

                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                      {item.location}
                    </p>

                    {isUnavailable && (
                      <div className="mt-3 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                        <span>
                          Currently unavailable ({item.quantityAvailable} of {item.quantityTotal} free).
                          You can still submit a request to record a shortage alert or waitlist.
                        </span>
                      </div>
                    )}

                    <div className="mt-auto pt-4">
                      <div className="flex items-baseline justify-between border-t border-slate-100 pt-3">
                        <div>
                          <span className="text-lg font-bold text-slate-900">
                            {formatCurrency(item.rentalPricePerHour)}
                          </span>
                          <span className="text-xs text-slate-500"> / hour</span>
                        </div>
                        {item.rentalPricePerAcre !== undefined && (
                          <span className="text-xs text-slate-500">
                            {formatCurrency(item.rentalPricePerAcre)} / acre
                          </span>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(item)}
                          className="btn-secondary py-2 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBookNow(item)}
                          className="btn-primary py-2 text-xs"
                        >
                          {isUnavailable ? 'Request Slot' : 'Book Now'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="card overflow-hidden">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={(nextPage) => {
                if (isPreviewMode) {
                  previewPagination.setPage(nextPage);
                } else {
                  setLivePage(nextPage);
                }
              }}
            />
          </div>
        </>
      )}

      {/* Details Modal */}
      <Modal
        open={Boolean(selectedEquipment)}
        onClose={() => setSelectedEquipment(null)}
        title={selectedEquipment?.name ?? 'Equipment Details'}
        description={
          selectedEquipment
            ? `${selectedEquipment.ownerBusinessName} · ${selectedEquipment.model}`
            : undefined
        }
        size="md"
        footer={
          selectedEquipment ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedEquipment(null)}
                className="btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedEquipment;
                  setSelectedEquipment(null);
                  handleBookNow(target);
                }}
                className="btn-primary"
              >
                Book This Equipment
              </button>
            </>
          ) : undefined
        }
      >
        {selectedEquipment && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedEquipment.availability} />
              <StatusBadge status={selectedEquipment.maintenanceStatus} />
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {selectedEquipment.category}
              </span>
            </div>
            <p className="text-slate-600">{selectedEquipment.description || 'No description provided.'}</p>
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <dt className="text-slate-400">Hourly Rate</dt>
                <dd className="font-semibold text-slate-900">
                  {formatCurrency(selectedEquipment.rentalPricePerHour)} / hr
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Per-Acre Rate</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedEquipment.rentalPricePerAcre
                    ? `${formatCurrency(selectedEquipment.rentalPricePerAcre)} / acre`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Service Zone (Text-Only)</dt>
                <dd className="font-medium text-slate-800">{selectedEquipment.location}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Fleet Units Available</dt>
                <dd className="font-medium text-slate-800">
                  {availabilityInfo
                    ? `${availabilityInfo.availableUnits} / ${availabilityInfo.totalUnits}`
                    : `${selectedEquipment.quantityAvailable} / ${selectedEquipment.quantityTotal}`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Power / Fuel</dt>
                <dd className="font-medium text-slate-800">
                  {[selectedEquipment.horsepower, selectedEquipment.fuelType]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Year</dt>
                <dd className="font-medium text-slate-800">
                  {selectedEquipment.yearOfManufacture ?? '—'}
                </dd>
              </div>
            </dl>
            {loadingAvailability && (
              <p className="text-xs text-slate-500">Checking live unit availability...</p>
            )}
            {availabilityInfo && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                <p className="font-semibold">
                  {availabilityInfo.bookable
                    ? 'Units available for scheduling'
                    : 'No units currently free'}
                </p>
                <p className="mt-0.5">{availabilityInfo.note}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
