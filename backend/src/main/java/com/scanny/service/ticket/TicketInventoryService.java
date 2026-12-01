package com.scanny.service.ticket;

import static com.scanny.service.ticket.TicketMetadataParser.parseOptionalString;

import com.scanny.dto.PublicTicketDtos;
import com.scanny.exception.ApiException;
import com.scanny.repository.TicketRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Inventory availability, class/table option parsing, price/capacity resolution and sale constraints. */
@Component
public class TicketInventoryService {

    private final TicketRepository ticketRepository;

    public TicketInventoryService(TicketRepository ticketRepository) {
        this.ticketRepository = ticketRepository;
    }

    public void assertInventoryAvailable(String masterId, String selection, Integer capacity, Instant now) {
        if (capacity == null) {
            return;
        }
        long sold = ticketRepository.countSoldByMasterAndType(masterId, selection);
        long held = ticketRepository.countActiveHoldsByMasterAndType(masterId, selection, now);
        if (sold + held >= capacity) {
            throw new ApiException(409, "Sold out — no more tickets left for " + selection);
        }
    }

    public void assertInventoryAvailableForQuantity(String masterId, String selection, Integer capacity, int quantity, Instant now) {
        if (capacity == null) {
            return;
        }
        long sold = ticketRepository.countSoldByMasterAndType(masterId, selection);
        long held = ticketRepository.countActiveHoldsByMasterAndType(masterId, selection, now);
        long available = capacity - sold - held;
        if (available <= 0) {
            throw new ApiException(409, "Sold out — no more tickets left for " + selection);
        }
        if (available < quantity) {
            throw new ApiException(409, "Only " + available + " ticket(s) left for " + selection
                + ". Reduce your quantity.");
        }
    }

    private InventorySnapshot inventoryFor(String masterId, String selection, Integer capacity, Instant now) {
        int sold = (int) ticketRepository.countSoldByMasterAndType(masterId, selection);
        int held = (int) ticketRepository.countActiveHoldsByMasterAndType(masterId, selection, now);
        if (capacity == null) {
            return new InventorySnapshot(null, sold, held, null, false);
        }
        int remaining = Math.max(0, capacity - sold - held);
        return new InventorySnapshot(capacity, sold, held, remaining, remaining == 0);
    }

    private record InventorySnapshot(
        Integer capacity,
        int sold,
        int held,
        Integer remaining,
        boolean soldOut
    ) {}

    public List<PublicTicketDtos.TicketClassOption> parseClasses(
            Map<String, Object> meta,
            String fallbackType,
            int fallbackPrice,
            String masterId,
            Instant now) {
        Object raw = meta.get("ticketClasses");
        List<PublicTicketDtos.TicketClassOption> classes = new ArrayList<>();
        if (raw instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    int price = parsePrice(map.get("fee"), fallbackPrice);
                    if (!name.isBlank() && !"null".equalsIgnoreCase(name)) {
                        Integer capacity = parseOptionalCapacity(map.get("capacity"));
                        InventorySnapshot inv = inventoryFor(masterId, name, capacity, now);
                        String saleEndsAt = parseOptionalString(map.get("saleEndsAt"));
                        boolean presaleRequired = parsePresaleRequired(map);
                        classes.add(new PublicTicketDtos.TicketClassOption(
                            name,
                            price,
                            inv.capacity(),
                            inv.sold(),
                            inv.held(),
                            inv.remaining(),
                            inv.soldOut(),
                            saleEndsAt,
                            presaleRequired
                        ));
                    }
                }
            }
        }
        if (classes.isEmpty()) {
            InventorySnapshot inv = inventoryFor(masterId, fallbackType, null, now);
            classes.add(new PublicTicketDtos.TicketClassOption(
                fallbackType,
                fallbackPrice,
                inv.capacity(),
                inv.sold(),
                inv.held(),
                inv.remaining(),
                inv.soldOut(),
                null,
                false
            ));
        }
        return classes;
    }

    public List<PublicTicketDtos.TicketTableOption> parseTables(
            Map<String, Object> meta,
            String masterId,
            Instant now) {
        Object raw = meta.get("tables");
        List<PublicTicketDtos.TicketTableOption> tables = new ArrayList<>();
        if (!(raw instanceof List<?> list)) {
            return tables;
        }
        for (Object item : list) {
            if (item instanceof Map<?, ?> map) {
                String name = String.valueOf(map.get("name"));
                if (name.isBlank() || "null".equalsIgnoreCase(name)) {
                    continue;
                }
                int seats = parsePrice(map.get("seats"), 0);
                int price = parsePrice(map.get("price"), 0);
                Integer capacity = parseOptionalCapacity(map.get("capacity"));
                InventorySnapshot inv = inventoryFor(masterId, name, capacity, now);
                String saleEndsAt = parseOptionalString(map.get("saleEndsAt"));
                tables.add(new PublicTicketDtos.TicketTableOption(
                    name,
                    seats,
                    price,
                    inv.capacity(),
                    inv.sold(),
                    inv.held(),
                    inv.remaining(),
                    inv.soldOut(),
                    saleEndsAt
                ));
            }
        }
        return tables;
    }

    public int resolveSelectionPrice(Map<String, Object> meta, String selection, int fallbackPrice) {
        Object rawClasses = meta.get("ticketClasses");
        boolean hasClasses = false;
        if (rawClasses instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.isBlank() || "null".equalsIgnoreCase(name)) {
                        continue;
                    }
                    hasClasses = true;
                    if (name.equalsIgnoreCase(selection)) {
                        return parsePrice(map.get("fee"), fallbackPrice);
                    }
                }
            }
        }
        Object rawTables = meta.get("tables");
        if (rawTables instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.equalsIgnoreCase(selection)) {
                        return parsePrice(map.get("price"), 0);
                    }
                }
            }
        }
        if (!hasClasses) {
            return fallbackPrice;
        }
        return -1;
    }

    public Integer resolveSelectionCapacity(Map<String, Object> meta, String selection) {
        Object rawClasses = meta.get("ticketClasses");
        if (rawClasses instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.equalsIgnoreCase(selection)) {
                        return parseOptionalCapacity(map.get("capacity"));
                    }
                }
            }
        }
        Object rawTables = meta.get("tables");
        if (rawTables instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.equalsIgnoreCase(selection)) {
                        return parseOptionalCapacity(map.get("capacity"));
                    }
                }
            }
        }
        return null;
    }

    public void validateClassSaleConstraints(Map<String, Object> meta, String selection, String providedCode, Instant now) {
        Object rawClasses = meta.get("ticketClasses");
        if (rawClasses instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.equalsIgnoreCase(selection)) {
                        String saleEndsAtStr = parseOptionalString(map.get("saleEndsAt"));
                        if (saleEndsAtStr != null) {
                            Instant classEnd = null;
                            try {
                                classEnd = Instant.parse(saleEndsAtStr);
                            } catch (Exception ignored) {
                            }
                            if (classEnd != null && now.isAfter(classEnd)) {
                                throw new ApiException(410, "Sales for ticket class " + selection + " have ended");
                            }
                        }
                        String presaleCode = parseOptionalString(map.get("presaleCode"));
                        boolean presaleReq = parsePresaleRequired(map);
                        if (presaleReq && presaleCode != null && !presaleCode.isBlank()) {
                            if (providedCode == null || !presaleCode.trim().equalsIgnoreCase(providedCode.trim())) {
                                throw new ApiException(403, "Invalid presale code for " + selection);
                            }
                        }
                        return;
                    }
                }
            }
        }
        Object rawTables = meta.get("tables");
        if (rawTables instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    String name = String.valueOf(map.get("name"));
                    if (name.equalsIgnoreCase(selection)) {
                        String saleEndsAtStr = parseOptionalString(map.get("saleEndsAt"));
                        if (saleEndsAtStr != null) {
                            Instant tableEnd = null;
                            try {
                                tableEnd = Instant.parse(saleEndsAtStr);
                            } catch (Exception ignored) {
                            }
                            if (tableEnd != null && now.isAfter(tableEnd)) {
                                throw new ApiException(410, "Sales for table " + selection + " have ended");
                            }
                        }
                        return;
                    }
                }
            }
        }
    }

    private static Integer parseOptionalCapacity(Object value) {
        if (value == null) {
            return null;
        }
        String digits = String.valueOf(value).replaceAll("[^0-9]", "").trim();
        if (digits.isBlank()) {
            return null;
        }
        int capacity = Integer.parseInt(digits);
        return capacity > 0 ? capacity : null;
    }

    private static int parsePrice(Object fee, int fallback) {
        if (fee == null) {
            return fallback;
        }
        String digits = String.valueOf(fee).replaceAll("[^0-9]", "");
        if (digits.isBlank()) {
            return fallback;
        }
        return Integer.parseInt(digits);
    }

    private static boolean parsePresaleRequired(Map<?, ?> map) {
        Object req = map.get("presaleRequired");
        if (req instanceof Boolean b) {
            return b;
        }
        if (req != null && "true".equalsIgnoreCase(String.valueOf(req).trim())) {
            return true;
        }
        Object code = map.get("presaleCode");
        return code != null && !String.valueOf(code).trim().isBlank() && !"null".equalsIgnoreCase(String.valueOf(code).trim());
    }
}
