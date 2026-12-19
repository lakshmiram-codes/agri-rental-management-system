import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Eye,
  MapPin,
  Star,
  Tractor,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import type { Equipment } from '@/types';
import { EQUIPMENT_CATEGORIES } from '@/utils/constants';
import { formatCurrency } from '@/utils/format';

export function EquipmentMarketplacePage() {
  const { equipment, isPreviewMode } = useAppData();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [priceFilter, setPriceFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('ALL');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  const debouncedSearch = useDebounce(search, 200);

  const locations = useMemo(() => {
    const unique = Array.from(new Set(equipment.map((item) => item.location)));
    return unique.sort().map((loc) => ({ value: loc, label: loc }));
  }, [equipment]);

  const filtered = useMemo(() => {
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
      if (priceFilter === '700_1200' && (item.rentalPricePerHour < 700 || item.rentalPricePerHour > 1200)) return false;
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
    equipment,
    debouncedSearch,
    categoryFilter,
    locationFilter,
    availabilityFilter,
    priceFilter,
    sortBy,
  ]);

  const pagination = usePagination(filtered, 6);

  const handleBookNow = (item: Equipment) => {
    navigate(`/farmer/book?equipmentId=${encodeURIComponent(item.id)}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment Marketplace"
        description={
          isPreviewMode
            ? 'Sample rental listings for sample. Availability shown is static local preview state, not live inventory.'
            : 'Browse agricultural machines available from verified rental owners.'
        }
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Catalog" showDot={false} /> : undefined}
      />

      {/* Filter Toolbar */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                pagination.resetPage();
              }}
              placeholder="Search machine, category, vendor, or zone..."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-7 md:justify-end">
            <FilterDropdown
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                pagination.resetPage();
              }}
              allLabel="All Categories"
              ariaLabel="Filter by category"
              options={EQUIPMENT_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <FilterDropdown
              value={locationFilter}
              onChange={(val) => {
                setLocationFilter(val);
                pagination.resetPage();
              }}
              allLabel="All Locations"
              ariaLabel="Filter by location"
              options={locations}
            />
            <FilterDropdown
              value={availabilityFilter}
              onChange={(val) => {
                setAvailabilityFilter(val);
                pagination.resetPage();
              }}
              allLabel="Any Status"
              ariaLabel="Filter by availability"
              options={[
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'BOOKED', label: 'Booked' },
                { value: 'MAINTENANCE', label: 'Maintenance' },
              ]}
            />
            <FilterDropdown
              value={priceFilter}
              onChange={(val) => {
                setPriceFilter(val);
                pagination.resetPage();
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
              onChange={setSortBy}
              allLabel="Sort: Default"
              ariaLabel="Sort equipment"
              options={[
                { value: 'PRICE_ASC', label: 'Price: Low to High' },
                { value: 'PRICE_DESC', label: 'Price: High to Low' },
                { value: 'RATING_DESC', label: 'Highest Rated' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Equipment Grid */}
      {pagination.paginatedItems.length === 0 ? (
        <EmptyState
          title="No matching equipment found"
          description="Try broadening your search keywords or resetting the category, location, and price filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {pagination.paginatedItems.map((item) => {
              const isUnavailable = item.availability !== 'AVAILABLE' || item.quantityAvailable === 0;
              return (
                <article key={item.id} className="card card-hover flex flex-col overflow-hidden">
                  {/* Visual header (offline-safe, zero broken external images) */}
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
                          Currently unavailable ({item.quantityAvailable} of {item.quantityTotal} free in sample).
                          You can still request a waitlisted/alternate slot.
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
                          onClick={() => setSelectedEquipment(item)}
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
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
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
            <p className="text-slate-600">{selectedEquipment.description}</p>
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
                <dt className="text-slate-400">Service Zone</dt>
                <dd className="font-medium text-slate-800">{selectedEquipment.location}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Sample Quantity Free</dt>
                <dd className="font-medium text-slate-800">
                  {selectedEquipment.quantityAvailable} / {selectedEquipment.quantityTotal}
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
          </div>
        )}
      </Modal>
    </div>
  );
}
