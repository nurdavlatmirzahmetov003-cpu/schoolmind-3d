package kz.qalamflow.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import kz.qalamflow.data.local.entity.UserEntity

@Dao
interface UserDao {
    @Insert suspend fun insertUser(user: UserEntity): Long
    @Query("SELECT * FROM users WHERE username = :username LIMIT 1")
    suspend fun findByUsername(username: String): UserEntity?
    @Query("SELECT * FROM users WHERE id = :id LIMIT 1")
    suspend fun findById(id: Long): UserEntity?
}
