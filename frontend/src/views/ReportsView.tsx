import React from 'react';
import { useMockData } from '../context/MockDataContext';
import { FileText, Download, Printer, Database } from 'lucide-react';

export const ReportsView: React.FC = () => {
  const { vehicles, drivers, deliveries, fuelRecords, maintenanceRecords } = useMockData();

  // Helper: Trigger file download in browser
  const downloadCSV = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 1. Export Fleet Vehicles Report
  const exportFleetCSV = () => {
    let csv = 'Vehicle ID,Registration Number,Type,Capacity (Tons),Fuel Type,Status,Insurance Expiry,Pollution Expiry,Address,Mileage\n';
    vehicles.forEach(v => {
      csv += `"${v.id}","${v.registrationNumber}","${v.type}",${v.capacity},"${v.fuelType}","${v.status}","${v.insuranceExpiry}","${v.pollutionCertificateExpiry}","${v.currentLocation.address.replace(/"/g, '""')}",${v.mileage}\n`;
    });
    downloadCSV(csv, `cargocloud_fleet_report_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // 2. Export Drivers report
  const exportDriversCSV = () => {
    let csv = 'Driver ID,Name,Phone,Email,License Number,License Expiry,Assigned Vehicle,Performance Score,Status\n';
    drivers.forEach(d => {
      csv += `"${d.id}","${d.name}","${d.phone}","${d.email}","${d.licenseNumber}","${d.licenseExpiry}","${d.assignedVehicleId || 'Unassigned'}",${d.performanceScore},"${d.status}"\n`;
    });
    downloadCSV(csv, `cargocloud_drivers_report_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // 3. Export Fuel Report
  const exportFuelCSV = () => {
    let csv = 'Fuel Record ID,Vehicle ID,Date,Fuel Quantity,Cost Per Unit,Total Cost,Odometer Reading\n';
    fuelRecords.forEach(f => {
      csv += `"${f.id}","${f.vehicleId}","${f.date}",${f.fuelQuantity},${f.costPerUnit},${f.totalCost},${f.odometerReading}\n`;
    });
    downloadCSV(csv, `cargocloud_fuel_report_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // 4. Export Delivery report
  const exportDeliveryCSV = () => {
    let csv = 'Delivery ID,Pickup Location,Destination,Weight (kg),Priority,Driver ID,Vehicle ID,Delivery Date,Status,Distance (km)\n';
    deliveries.forEach(d => {
      csv += `"${d.id}","${d.pickupLocation.replace(/"/g, '""')}","${d.destination.replace(/"/g, '""')}",${d.packageWeight},"${d.priority}","${d.assignedDriverId || 'N/A'}","${d.assignedVehicleId || 'N/A'}","${d.deliveryDate}","${d.status}",${d.distanceKm}\n`;
    });
    downloadCSV(csv, `cargocloud_deliveries_report_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // 5. Export Maintenance Report
  const exportMaintenanceCSV = () => {
    let csv = 'Service Job ID,Vehicle ID,Service Date,Service Type,Cost (INR),Status,Description\n';
    maintenanceRecords.forEach(m => {
      csv += `"${m.id}","${m.vehicleId}","${m.serviceDate}","${m.serviceType}",${m.cost},"${m.status}","${m.description.replace(/"/g, '""')}"\n`;
    });
    downloadCSV(csv, `cargocloud_maintenance_report_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // PDF Download: Triggers standard browser print dialog for an optimized window layout
  const printReport = (title: string, dataHeaders: string[], dataRows: any[][]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const tableHeadersHTML = dataHeaders.map(h => `<th style="padding: 10px; border-bottom: 2px solid #ddd; text-align: left;">${h}</th>`).join('');
    const tableRowsHTML = dataRows.map(row => 
      `<tr>${row.map(cell => `<td style="padding: 10px; border-bottom: 1px solid #eee;">${cell}</td>`).join('')}</tr>`
    ).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: 'Inter', sans-serif; color: #333; padding: 40px; }
            h1 { font-size: 20px; font-weight: 800; border-bottom: 3px solid #3b5ef6; padding-bottom: 10px; margin-bottom: 20px; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            .meta { font-size: 11px; color: #666; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <h1>CargoCloud Operations Report</h1>
          <div class="meta">
            <strong>Report:</strong> ${title}<br/>
            <strong>Generated At:</strong> ${new Date().toLocaleString()}<br/>
            <strong>System:</strong> Secure Enterprise Node Cloud
          </div>
          <table>
            <thead>
              <tr>${tableHeadersHTML}</tr>
            </thead>
            <tbody>
              ${tableRowsHTML}
            </tbody>
          </table>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintFleet = () => {
    const headers = ['Vehicle ID', 'Reg Number', 'Type', 'Fuel Config', 'Current Yard Status'];
    const rows = vehicles.map(v => [v.id, v.registrationNumber, v.type, `${v.fuelType} (${v.mileage} efficiency)`, v.status]);
    printReport('Active Fleet Audit Summary', headers, rows);
  };

  const handlePrintDrivers = () => {
    const headers = ['Driver ID', 'Operator Name', 'Commercial License', 'License Expiry', 'Duty Status', 'Score'];
    const rows = drivers.map(d => [d.id, d.name, d.licenseNumber, d.licenseExpiry, d.status, `${d.performanceScore}/100`]);
    printReport('Personnel and Driver Registry', headers, rows);
  };

  const handlePrintFuel = () => {
    const headers = ['Odo Refuel ID', 'Vehicle ID', 'Refuel Date', 'Fuel Liters/kWh', 'Total Invoice'];
    const rows = fuelRecords.map(f => [f.id, f.vehicleId, f.date, f.fuelQuantity, `INR ${f.totalCost}`]);
    printReport('Fuel Auditing Expenses Logs', headers, rows);
  };

  const handlePrintDeliveries = () => {
    const headers = ['Delivery ID', 'Origin Depot', 'Destination Hub', 'Load (kg)', 'Schedule Date', 'Status'];
    const rows = deliveries.map(d => [d.id, d.pickupLocation, d.destination, d.packageWeight, d.deliveryDate, d.status]);
    printReport('Logistics Dispatch Shipments', headers, rows);
  };

  const handlePrintMaintenance = () => {
    const headers = ['Job ID', 'Vehicle ID', 'Service Date', 'Service Class', 'Total Cost', 'Status'];
    const rows = maintenanceRecords.map(m => [m.id, m.vehicleId, m.serviceDate, m.serviceType, `INR ${m.cost}`, m.status]);
    printReport('Maintenance Operations & Audits', headers, rows);
  };

  const reports = [
    {
      title: "Fleet Vehicles Report",
      description: "Comprehensive registry of all registered trucks, vans, capacities, and compliance checks.",
      csvAction: exportFleetCSV,
      pdfAction: handlePrintFleet
    },
    {
      title: "Personnel / Driver Report",
      description: "List of licensed delivery operators, current assigned vehicles, and safety scores.",
      csvAction: exportDriversCSV,
      pdfAction: handlePrintDrivers
    },
    {
      title: "Fuel Expenses Report",
      description: "Detailed accounting of all fuel purchases, odometer readings, and refueling timelines.",
      csvAction: exportFuelCSV,
      pdfAction: handlePrintFuel
    },
    {
      title: "Logistics Deliveries Report",
      description: "Audit ledger of all packages, pickup locations, destinations, priorities, and delivery statuses.",
      csvAction: exportDeliveryCSV,
      pdfAction: handlePrintDeliveries
    },
    {
      title: "Maintenance Service Report",
      description: "Records of routine check-ups, repair services, parts replacement costs, and vehicle health.",
      csvAction: exportMaintenanceCSV,
      pdfAction: handlePrintMaintenance
    }
  ];

  return (
    <div className="space-y-6 animate-accordion-down">
      
      {/* Introduction Card */}
      <div className="bg-card border border-border p-5 rounded-2xl shadow-sm flex items-center gap-4">
        <div className="p-3 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-2xl flex-shrink-0">
          <Database size={24} />
        </div>
        <div>
          <h3 className="font-extrabold text-sm text-foreground uppercase">Operations Auditing Center</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Download cryptographic spreadsheets or trigger printable PDF reports of live logistics data logs.
          </p>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reports.map((report, idx) => (
          <div key={idx} className="bg-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-brand-500/20 transition-all">
            
            {/* Header */}
            <div>
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-brand-500 mb-4">
                <FileText size={18} />
              </div>
              <h4 className="font-bold text-sm text-foreground tracking-tight">{report.title}</h4>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{report.description}</p>
            </div>

            {/* Actions */}
            <div className="border-t border-border/80 mt-6 pt-4 grid grid-cols-2 gap-3">
              <button
                onClick={report.csvAction}
                className="flex items-center justify-center gap-1.5 py-2 px-3 border border-border rounded-xl text-xs font-semibold hover:bg-muted text-foreground transition-colors cursor-pointer"
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
              <button
                onClick={report.pdfAction}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-brand-600/10 cursor-pointer"
              >
                <Printer size={13} />
                <span>Print PDF</span>
              </button>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
};
