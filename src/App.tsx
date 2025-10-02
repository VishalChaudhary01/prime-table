import 'primereact/resources/themes/lara-light-cyan/theme.css';
import 'primeicons/primeicons.css';
import { useEffect, useRef, useState } from 'react';
import { DataTable, type DataTablePageEvent } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { OverlayPanel } from 'primereact/overlaypanel';

interface TableData {
  id: number;
  title: string;
  place_of_origin: string;
  artist_display: string;
  inscriptions: string;
  date_start: string;
  date_end: string;
}

interface Pagination {
  current_page: number;
  limit: number;
  total: number;
  total_pages: number;
}

interface FetchedData {
  tableData: TableData[];
  pagination: Pagination;
}

function App() {
  const [loading, setLoading] = useState(false);
  const [fetchedData, setFetchedData] = useState<FetchedData | null>(null);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [selectNumber, setSelectNumber] = useState<number>(0);

  const overlayRef = useRef<OverlayPanel>(null);

  async function fetchData(pageNumber: number = 1) {
    setLoading(true);
    const res = await fetch(
      `https://api.artic.edu/api/v1/artworks?page=${pageNumber}`
    );
    const json = await res.json();

    const tableData: TableData[] = json.data.map((item: any) => ({
      id: item.id,
      title: item.title,
      place_of_origin: item.place_of_origin,
      artist_display: item.artist_display,
      inscriptions: item.inscriptions,
      date_start: item.date_start,
      date_end: item.date_end,
    }));

    const pagination: Pagination = {
      current_page: json.pagination.current_page,
      limit: json.pagination.limit,
      total: json.pagination.total,
      total_pages: json.pagination.total_pages,
    };

    setFetchedData({ tableData, pagination });
    setLoading(false);
  }

  useEffect(() => {
    fetchData();
  }, []);

  // Here We can seperate loading and error handling
  if (loading || !fetchedData)
    return (
      <i className="pi pi-spin pi-spinner" style={{ fontSize: '5rem' }}></i>
    );

  const selectionObjects = fetchedData.tableData.filter((row) =>
    selectedRows.includes(row.id)
  );

  const onSelectionChange = (e: { value: TableData[] }) => {
    const newSelectedIds = e.value.map((row) => row.id);

    setSelectedRows((prev) => {
      const currentPageIds = fetchedData.tableData.map((row) => row.id);

      const filteredPrev = prev.filter((id) => !currentPageIds.includes(id));

      return [...filteredPrev, ...newSelectedIds];
    });
  };

  const selectNRows = async () => {
    if (!fetchedData) return;
    const requested = Math.floor(selectNumber);
    if (requested <= 0) return;

    try {
      const limit = fetchedData.pagination.limit || 12;
      const total = fetchedData.pagination.total;
      const currentPage = fetchedData.pagination.current_page;

      const startIndex = (currentPage - 1) * limit;
      if (startIndex >= total) {
        overlayRef.current?.hide();
        return;
      }

      const maxSelectable = total - startIndex;
      const toSelectCount = Math.min(requested, maxSelectable);

      const collectedIds: number[] = [];

      const processPageData = (pageData: any[], offsetInPage: number) => {
        for (
          let i = offsetInPage;
          i < pageData.length && collectedIds.length < toSelectCount;
          i++
        ) {
          const id = pageData[i].id;
          collectedIds.push(id);
        }
      };

      const firstPageToRead = Math.floor(startIndex / limit) + 1;
      const lastIndex = startIndex + toSelectCount - 1;
      const lastPageToRead = Math.floor(lastIndex / limit) + 1;

      for (let page = firstPageToRead; page <= lastPageToRead; page++) {
        const offsetInPage = page === firstPageToRead ? startIndex % limit : 0;

        if (page === fetchedData.pagination.current_page) {
          processPageData(fetchedData.tableData, offsetInPage);
        } else {
          const res = await fetch(
            `https://api.artic.edu/api/v1/artworks?page=${page}`
          );
          const json = await res.json();
          const pageData = json.data;
          processPageData(pageData, offsetInPage);
        }

        if (collectedIds.length >= toSelectCount) break;
      }

      setSelectedRows((prev) =>
        Array.from(new Set([...prev, ...collectedIds]))
      );
    } catch (err) {
      console.error('selectNRows error', err);
    } finally {
      overlayRef.current?.hide();
    }
  };

  return (
    <DataTable
      dataKey="id"
      value={fetchedData.tableData}
      selectionMode={'checkbox'}
      selection={selectionObjects}
      onSelectionChange={onSelectionChange}
      tableStyle={{ minWidth: '50rem' }}
      paginator
      lazy
      rows={12}
      first={(fetchedData.pagination.current_page - 1) * 12}
      totalRecords={fetchedData.pagination.total}
      onPage={(e: DataTablePageEvent) => {
        fetchData(e.page! + 1);
      }}
    >
      <Column
        selectionMode="multiple"
        header={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Currently, the header checkbox and the dropdown icon (pi-angle-down) appear in reverse order. 
            To fix this, we would need to implement a custom checkbox with its own onChange handling. 
            To keep it simple and easy to maintain, I have not implemented that for now. */}
            <i
              className="pi pi-angle-down"
              style={{ fontSize: '1.5rem' }}
              onClick={(e) => overlayRef.current?.toggle(e)}
            ></i>

            <OverlayPanel ref={overlayRef}>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  width: '150px',
                }}
              >
                <input
                  type="number"
                  min={1}
                  max={fetchedData.pagination.total}
                  value={selectNumber}
                  onChange={(e) => setSelectNumber(Number(e.target.value))}
                />
                <Button label="Select" onClick={selectNRows} />
              </div>
            </OverlayPanel>
          </div>
        }
      ></Column>

      <Column field="title" header="Title"></Column>
      <Column field="place_of_origin" header="Place of Origin"></Column>
      <Column field="artist_display" header="Artist"></Column>
      <Column field="inscriptions" header="Inscriptions"></Column>
      <Column field="date_start" header="Start Date"></Column>
      <Column field="date_end" header="End Date"></Column>
    </DataTable>
  );
}

export default App;
