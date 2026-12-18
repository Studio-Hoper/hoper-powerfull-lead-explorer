# Google Places API (New)

## Endpoint

```text
POST https://places.googleapis.com/v1/places:searchText
GET  https://places.googleapis.com/v1/places/{placeId}
```

Headers:

```text
X-Goog-Api-Key: $GOOGLE_MAPS_API_KEY
X-Goog-FieldMask: ...
Content-Type: application/json
```

## Batas

- `pageSize` maksimum 20.
- Text Search maksimum 60 hasil per query.
- Hasil tidak dijamin konsisten untuk request identik.
- Setiap query dan detail dapat dikenai biaya.

## Field mask discovery

```text
places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.types,places.businessStatus,nextPageToken
```

## Field mask details

```text
id,displayName,formattedAddress,nationalPhoneNumber,internationalPhoneNumber,websiteUri,rating,userRatingCount,regularOpeningHours,businessStatus,types,primaryType,googleMapsUri,location
```

## Coverage

Untuk area luas, pecah per kecamatan/kelurahan dan keyword. Jangan hanya menaikkan `pageSize`; batas tetap 20 per halaman dan 60 per query.

## Larangan

- Jangan scrape HTML Google Maps.
- Jangan memakai Places API untuk membangun database permanen seluruh konten.
- Jangan menampilkan data tanpa atribusi yang diwajibkan.
